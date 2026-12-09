/**
 * Pixelfed のポートフォリオ（/i/portfolio/ユーザー名）に選んだ写真を、ビルド時に取得する。
 * Pixelfed は他サイトへの iframe 埋め込みを許可していないので、データを取り込んで自前で表示する。
 */
import { resolveHttpUrl, type Fetcher } from './ogp';
import type { Photo } from './gallery';

const TIMEOUT_MS = 10_000;

/** https://pixelfed.tokyo/i/portfolio/Laplusdestiny → { origin, username } */
export function parsePortfolioUrl(url: string): { origin: string; username: string } | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const match = parsed.pathname.match(/^\/i\/portfolio\/([^/]+)\/?$/);
  if (!match || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) return undefined;
  return { origin: parsed.origin, username: decodeURIComponent(match[1]) };
}

/** 本文からハッシュタグを除き、最初の行だけを返す（写真の説明に使う） */
export function cleanCaption(text: string | null | undefined): string | undefined {
  const firstLine = (text ?? '')
    .split('\n')
    .map((line) => line.replace(/(^|\s)#\S+/g, ' ').replace(/\s+/g, ' ').trim())
    .find((line) => line !== '');
  return firstLine || undefined;
}

interface PixelfedMedia {
  type?: string;
  url?: string;
  description?: string | null;
  is_nsfw?: number | boolean;
}

interface PixelfedStatus {
  url?: string;
  created_at?: string;
  content_text?: string | null;
  sensitive?: boolean;
  pf_type?: string;
  media_attachments?: PixelfedMedia[];
}

/**
 * ポートフォリオ API の投稿一覧を写真の一覧に変える。
 * 1 投稿につき最初の 1 枚を使う。閲覧注意（センシティブ）の投稿は載せない。
 */
export function statusesToPhotos(statuses: unknown, base: string): Photo[] {
  if (!Array.isArray(statuses)) return [];
  const photos: Photo[] = [];
  for (const status of statuses as PixelfedStatus[]) {
    if (status.pf_type && !['photo', 'photo:album'].includes(status.pf_type)) continue;
    if (status.sensitive) continue;
    const media = status.media_attachments?.find((m) => m.type === 'image' && m.url);
    if (!media || media.is_nsfw) continue;
    const src = resolveHttpUrl(media.url!, base);
    if (!src) continue;

    const caption = cleanCaption(status.content_text);
    const date = status.created_at ? new Date(status.created_at) : undefined;
    photos.push({
      src,
      alt: media.description?.trim() || caption || '写真',
      caption,
      link: status.url ? resolveHttpUrl(status.url, base) : undefined,
      date: date && !Number.isNaN(date.getTime()) ? date : undefined,
    });
  }
  return photos;
}

async function getJson(url: string, fetcher: Fetcher): Promise<unknown> {
  const res = await fetcher(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchPixelfedPortfolio(portfolioUrl: string, fetcher: Fetcher = fetch): Promise<Photo[]> {
  const target = parsePortfolioUrl(portfolioUrl);
  if (!target) {
    console.warn(`[pixelfed] ポートフォリオの URL ではありません: ${portfolioUrl}`);
    return [];
  }
  try {
    // ユーザー名からアカウント ID を調べ、ポートフォリオの一覧を取得する
    const lookupUrl = `${target.origin}/api/v1/accounts/lookup?acct=${encodeURIComponent(target.username)}`;
    const account = (await getJson(lookupUrl, fetcher)) as { id?: string };
    if (!account?.id) throw new Error('アカウントが見つかりません');
    const feed = await getJson(`${target.origin}/api/portfolio/${encodeURIComponent(account.id)}/feed`, fetcher);
    return statusesToPhotos(feed, target.origin);
  } catch (error) {
    console.warn(`[pixelfed] ${portfolioUrl}: ${error instanceof Error ? error.message : error}`);
    return [];
  }
}
