/**
 * src/data/works.json に並べた URL から、作品カードに必要な情報を組み立てる。
 * GitHub のリポジトリは API の情報を優先し、それ以外のサイトは OGP を使う。
 */
import { fetchOgp, type Fetcher } from './ogp';
import { fetchRepo, parseGitHubRepoUrl, type RepoInfo } from './github';

/** works.json の 1 件。url 以外は OGP や GitHub の値を上書きしたいときだけ書く */
export interface WorkEntry {
  url: string;
  title?: string;
  description?: string;
  image?: string;
}

export interface Work {
  url: string;
  title: string;
  description?: string;
  /** OGP 画像の URL（最適化前） */
  image?: string;
  repo?: RepoInfo;
}

export interface LoadWorksOptions {
  githubToken?: string;
  fetcher?: Fetcher;
}

export async function loadWork(entry: WorkEntry, options: LoadWorksOptions = {}): Promise<Work> {
  const gh = parseGitHubRepoUrl(entry.url);
  const [ogp, repo] = await Promise.all([
    fetchOgp(entry.url, options.fetcher),
    gh ? fetchRepo(gh.owner, gh.repo, { token: options.githubToken, fetcher: options.fetcher }) : undefined,
  ]);

  return {
    url: entry.url,
    // GitHub の og:title は「GitHub - owner/repo: 説明」と長いので、リポジトリ名を使う
    title: entry.title ?? repo?.name ?? gh?.repo ?? ogp?.title ?? entry.url,
    description: entry.description ?? repo?.description ?? ogp?.description,
    image: entry.image ?? ogp?.image,
    repo,
  };
}

export function loadWorks(entries: WorkEntry[], options: LoadWorksOptions = {}): Promise<Work[]> {
  return Promise.all(entries.map((entry) => loadWork(entry, options)));
}
