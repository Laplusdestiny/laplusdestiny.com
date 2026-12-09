/**
 * 写真（撮ったもの）の取得元を切り替える。src/data/gallery.json の source で選ぶ。
 *   pixelfed … Pixelfed のポートフォリオに選んだ写真を取り込む
 *   manual   … gallery.json に並べた画像 URL をそのまま使う
 */
import type { Fetcher } from './ogp';
import { fetchPixelfedPortfolio, parsePortfolioUrl } from './pixelfed';

export interface Photo {
  /** 元画像の URL（ビルド時に取得して最適化する） */
  src: string;
  alt: string;
  caption?: string;
  /** 元の投稿ページ */
  link?: string;
  date?: Date;
}

export interface ManualPhoto {
  url: string;
  alt: string;
  caption?: string;
  link?: string;
}

export interface GalleryConfig {
  source: string;
  pixelfed?: { portfolio?: string };
  manual?: ManualPhoto[];
}

export interface Gallery {
  photos: Photo[];
  /** 写真の置き場所（「〜で見る」リンクに使う） */
  origin?: { name: string; url: string };
}

export async function loadGallery(config: GalleryConfig, fetcher?: Fetcher): Promise<Gallery> {
  switch (config.source) {
    case 'pixelfed': {
      const portfolio = config.pixelfed?.portfolio;
      const target = portfolio ? parsePortfolioUrl(portfolio) : undefined;
      if (!portfolio || !target) {
        console.warn(`[gallery] pixelfed.portfolio にポートフォリオの URL を設定してください: ${portfolio ?? '(未設定)'}`);
        return { photos: [] };
      }
      return {
        photos: await fetchPixelfedPortfolio(portfolio, fetcher),
        origin: { name: `Pixelfed（${new URL(target.origin).host}）`, url: portfolio },
      };
    }
    case 'manual':
      return {
        photos: (config.manual ?? []).map((photo) => ({
          src: photo.url,
          alt: photo.alt,
          caption: photo.caption ?? photo.alt,
          link: photo.link,
        })),
      };
    default:
      console.warn(`[gallery] 不明な source です: ${config.source}`);
      return { photos: [] };
  }
}
