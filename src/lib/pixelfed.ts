/**
 * Pixelfed 公式のプロフィール埋め込み（/ユーザー名/embed）の URL を組み立てる。
 * 埋め込みは訪問者のブラウザが表示のたびに読み込むので、投稿するとビルドなしで反映される。
 * （ポートフォリオ画面は Pixelfed 本体が iframe を禁止しているため埋め込めない）
 */
export interface PixelfedEmbed {
  /** プロフィールページ */
  profileUrl: string;
  /** iframe に入れる URL */
  embedUrl: string;
  /** 高さの受け渡し（postMessage）で相手を確かめるのに使う */
  origin: string;
  host: string;
  username: string;
}

/**
 * プロフィールの URL（https://pixelfed.tokyo/Laplusdestiny）から埋め込みの情報を作る。
 * ポートフォリオ（/i/portfolio/ユーザー名）や @ 付きの URL を書いても受け付ける。
 */
export function pixelfedEmbed(profileUrl: string): PixelfedEmbed | undefined {
  let url: URL;
  try {
    url = new URL(profileUrl);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  const match = url.pathname.match(/^\/(?:i\/portfolio\/)?@?([A-Za-z0-9_.-]+)\/?$/);
  if (!match) return undefined;
  const username = match[1];
  return {
    profileUrl: `${url.origin}/${username}`,
    embedUrl: `${url.origin}/${username}/embed`,
    origin: url.origin,
    host: url.host,
    username,
  };
}
