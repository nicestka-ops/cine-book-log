import { MediaCategory, MediaSearchCandidate } from '../types/media';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
// 高画質な実物ポスター画像URL（w780）
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w780';
const GOOGLE_BOOKS_BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

interface TmdbSearchItem {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  genre_ids?: number[];
}

interface TmdbTvDetail {
  id: number;
  overview?: string;
  first_air_date?: string;
  last_air_date?: string;
  networks?: Array<{ name: string }>;
  production_companies?: Array<{ name: string }>;
}

interface TmdbMovieDetail {
  id: number;
  overview?: string;
  release_date?: string;
  production_companies?: Array<{ name: string }>;
  credits?: {
    crew?: Array<{ job?: string; name?: string }>;
  };
}

interface GoogleBookImageLinks {
  extraLarge?: string;
  large?: string;
  medium?: string;
  small?: string;
  thumbnail?: string;
  smallThumbnail?: string;
}

interface GoogleBookVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    imageLinks?: GoogleBookImageLinks;
  };
}

export function getTmdbApiKey(): string {
  return (import.meta.env.VITE_TMDB_API_KEY as string | undefined)?.trim() ?? '';
}

export function isTmdbConfigured(): boolean {
  return getTmdbApiKey().length > 0;
}

export function getGoogleBooksApiKey(): string {
  return (import.meta.env.VITE_GOOGLE_BOOKS_API_KEY as string | undefined)?.trim() ?? '';
}

/**
 * TMDB v3 APIキー (32文字hex) と v4 Read Access Token (JWT: eyJ...) の両方に対応する共通フェッチ
 */
async function fetchTmdbJson<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = getTmdbApiKey();
  if (!key) {
    throw new Error(
      'TMDB APIキーが設定されていません。.env に VITE_TMDB_API_KEY を設定してください。'
    );
  }

  const isBearerToken = key.startsWith('eyJ') || key.length > 64;
  const url = new URL(`${TMDB_BASE_URL}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  if (!isBearerToken) {
    url.searchParams.set('api_key', key);
  }

  const headers: HeadersInit = isBearerToken
    ? {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
      }
    : {
        Accept: 'application/json',
      };

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    throw new Error(`TMDB API エラー (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

function normalizeDateString(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  if (/^\d{4}$/.test(trimmed)) return `${trimmed}-01-01`;
  return '';
}

function stripHtmlTags(text?: string): string {
  if (!text) return '';
  return text.replace(/<[^>]*>/g, '').trim();
}

/**
 * Google Books の表紙サムネイルURLを高解像度HTTPS URLへ変換
 */
function resolveGoogleBooksCoverUrl(links?: GoogleBookImageLinks): string {
  if (!links) return '';
  const raw =
    links.large ||
    links.medium ||
    links.extraLarge ||
    links.thumbnail ||
    links.smallThumbnail ||
    '';
  if (!raw) return '';
  return raw
    .replace(/^http:\/\//i, 'https://')
    .replace('&edge=curl', '');
}

/**
 * TMDB API から映画・ドラマ・アニメの実物ポスター画像・概要・公開日を検索（日本語 language=ja-JP）
 */
async function searchViaTmdb(
  category: 'movie' | 'drama' | 'anime',
  query: string
): Promise<MediaSearchCandidate[]> {
  const endpoint = category === 'movie' ? '/search/movie' : '/search/tv';
  const data = await fetchTmdbJson<{ results?: TmdbSearchItem[] }>(endpoint, {
    language: 'ja-JP',
    query,
    include_adult: 'false',
  });

  let items = data.results ?? [];

  // アニメ選択時は Animation (genre_id: 16) を上位に、ドラマ選択時は実写TVシリーズを上位に並び替え
  if (category === 'anime') {
    items = [...items].sort((a, b) => {
      const aAnime = a.genre_ids?.includes(16) ? 1 : 0;
      const bAnime = b.genre_ids?.includes(16) ? 1 : 0;
      return bAnime - aAnime;
    });
  } else if (category === 'drama') {
    items = [...items].sort((a, b) => {
      const aAnime = a.genre_ids?.includes(16) ? 1 : 0;
      const bAnime = b.genre_ids?.includes(16) ? 1 : 0;
      return aAnime - bAnime;
    });
  }

  return items.slice(0, 12).map((item) => {
    const title = item.title || item.name || '無題';
    const rawDate = item.release_date || item.first_air_date || '';
    const releaseDate = normalizeDateString(rawDate);
    const year = rawDate ? rawDate.slice(0, 4) : '';
    // 画像生成は一切行わず、TMDBの実物ポスター画像URLのみを使用
    const posterUrl = item.poster_path ? `${TMDB_POSTER_BASE}${item.poster_path}` : '';
    const orig = item.original_title || item.original_name || '';

    return {
      externalId: `tmdb-${category === 'movie' ? 'movie' : 'tv'}-${item.id}`,
      category,
      title,
      subtitle: orig && orig !== title ? orig : undefined,
      posterUrl,
      releaseDate,
      endDate: '',
      year,
      overview: (item.overview ?? '').trim(),
      source: 'tmdb',
    };
  });
}

interface ItunesEbookItem {
  trackId: number;
  trackName?: string;
  artistName?: string;
  releaseDate?: string;
  description?: string;
  artworkUrl100?: string;
}

/**
 * Google Books API がキー未設定時のレート制限 (HTTP 429) になった際の
 * Apple Books (iTunes Search API JP) 実物表紙・概要フォールバック
 */
async function searchViaAppleBooksJp(query: string): Promise<MediaSearchCandidate[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', query);
  url.searchParams.set('country', 'jp');
  url.searchParams.set('media', 'ebook');
  url.searchParams.set('limit', '12');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`書籍検索API エラー (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { results?: ItunesEbookItem[] };
  const items = data.results ?? [];

  return items.map((item) => {
    const title = item.trackName || '無題の書籍';
    const releaseDate = normalizeDateString(item.releaseDate);
    const year = releaseDate ? releaseDate.slice(0, 4) : '';
    const posterUrl = item.artworkUrl100
      ? item.artworkUrl100.replace(/100x100bb/i, '600x900bb')
      : '';

    return {
      externalId: `ibooks-${item.trackId}`,
      category: 'novel',
      title,
      subtitle: item.artistName ? `${item.artistName} 著` : undefined,
      posterUrl,
      releaseDate,
      endDate: '',
      year,
      overview: stripHtmlTags(item.description),
      source: 'google_books',
    };
  });
}

/**
 * Google Books API から小説・書籍等の実物表紙画像・概要・出版日を検索
 */
async function searchViaGoogleBooks(
  query: string
): Promise<{ candidates: MediaSearchCandidate[]; provider: string }> {
  const apiKey = getGoogleBooksApiKey();
  const url = new URL(GOOGLE_BOOKS_BASE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '12');
  url.searchParams.set('printType', 'books');
  if (apiKey) {
    url.searchParams.set('key', apiKey);
  }

  const res = await fetch(url.toString());
  if (res.status === 429 && !apiKey) {
    // キー未設定でGoogle Booksの匿名IP制限に達した場合は Apple Books JP 公開APIから実物表紙・概要を取得
    const fallbackCandidates = await searchViaAppleBooksJp(query);
    return {
      candidates: fallbackCandidates,
      provider: 'Apple Books API (Google Books 429 フォールバック)',
    };
  }
  if (!res.ok) {
    throw new Error(
      res.status === 429
        ? 'Google Books API のリクエスト上限（HTTP 429）に達しました。.env に VITE_GOOGLE_BOOKS_API_KEY を設定してください。'
        : `Google Books API エラー (HTTP ${res.status})`
    );
  }

  const data = (await res.json()) as { items?: GoogleBookVolume[] };
  const items = data.items ?? [];

  return {
    provider: 'Google Books API',
    candidates: items.map((vol) => {
      const info = vol.volumeInfo ?? {};
      const fullTitle = [info.title, info.subtitle].filter(Boolean).join(' ');
      const title = fullTitle || '無題の書籍';
      const releaseDate = normalizeDateString(info.publishedDate);
      const year = info.publishedDate ? info.publishedDate.slice(0, 4) : '';
      const posterUrl = resolveGoogleBooksCoverUrl(info.imageLinks);
      const authors = info.authors?.join('・');
      const subtitle = [authors, info.publisher].filter(Boolean).join(' / ');

      return {
        externalId: `gbooks-${vol.id}`,
        category: 'novel',
        title,
        subtitle: subtitle || undefined,
        posterUrl,
        releaseDate,
        endDate: '',
        year,
        overview: stripHtmlTags(info.description),
        source: 'google_books',
      };
    }),
  };
}

export interface SearchMediaResult {
  candidates: MediaSearchCandidate[];
  providerLabel: string;
  errorMessage?: string;
}

/**
 * カテゴリーとキーワードから外部API（TMDB / Google Books）を検索して実物画像・概要を取得
 */
export async function searchMediaCandidates(
  category: MediaCategory,
  query: string
): Promise<SearchMediaResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      candidates: [],
      providerLabel: category === 'novel' ? 'Google Books API' : 'TMDB API (ja-JP)',
    };
  }

  if (category === 'novel') {
    try {
      const { candidates, provider } = await searchViaGoogleBooks(trimmed);
      return {
        candidates,
        providerLabel: provider,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '書籍データの取得に失敗しました。';
      return {
        candidates: [],
        providerLabel: 'Google Books API',
        errorMessage: msg,
      };
    }
  }

  // 映画・ドラマ・アニメ: TMDB API
  if (!isTmdbConfigured()) {
    return {
      candidates: [],
      providerLabel: 'TMDB API (未設定)',
      errorMessage:
        '映画・ドラマ・アニメの自動検索には .env（またはVercel環境変数）の VITE_TMDB_API_KEY 設定が必要です。',
    };
  }

  try {
    const candidates = await searchViaTmdb(category, trimmed);
    return {
      candidates,
      providerLabel: 'TMDB API (ja-JP)',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TMDB API からの取得に失敗しました。';
    return {
      candidates: [],
      providerLabel: 'TMDB API (ja-JP)',
      errorMessage: msg,
    };
  }
}

/**
 * 候補選択時に詳細エンドポイントから放映期間（終了日）・監督/制作会社・詳細な概要を追加取得する
 */
export async function enrichSelectedCandidate(
  candidate: MediaSearchCandidate
): Promise<MediaSearchCandidate> {
  if (candidate.source === 'tmdb' && isTmdbConfigured()) {
    try {
      if (candidate.externalId.startsWith('tmdb-tv-')) {
        const tvId = candidate.externalId.replace('tmdb-tv-', '');
        const detail = await fetchTmdbJson<TmdbTvDetail>(`/tv/${tvId}`, {
          language: 'ja-JP',
        });
        const studio =
          detail.networks?.[0]?.name ||
          detail.production_companies?.[0]?.name ||
          candidate.subtitle;

        return {
          ...candidate,
          releaseDate: normalizeDateString(detail.first_air_date) || candidate.releaseDate,
          endDate: normalizeDateString(detail.last_air_date) || candidate.endDate || '',
          subtitle: studio,
          overview: detail.overview?.trim() || candidate.overview,
        };
      }

      if (candidate.externalId.startsWith('tmdb-movie-')) {
        const movieId = candidate.externalId.replace('tmdb-movie-', '');
        const detail = await fetchTmdbJson<TmdbMovieDetail>(`/movie/${movieId}`, {
          language: 'ja-JP',
          append_to_response: 'credits',
        });
        const director = detail.credits?.crew?.find((c) => c.job === 'Director')?.name;
        const company = detail.production_companies?.[0]?.name;
        const subtitle = director
          ? `${director} 監督`
          : company || candidate.subtitle;

        return {
          ...candidate,
          releaseDate: normalizeDateString(detail.release_date) || candidate.releaseDate,
          subtitle,
          overview: detail.overview?.trim() || candidate.overview,
        };
      }
    } catch (err) {
      console.warn('Failed to enrich TMDB details:', err);
    }
  }

  return candidate;
}
