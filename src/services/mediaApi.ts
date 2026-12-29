import { MediaCategory, MediaSearchCandidate } from '../types/media';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w780';
const GOOGLE_BOOKS_BASE_URL = 'https://www.googleapis.com/books/v1/volumes';
const JIKAN_ANIME_BASE_URL = 'https://api.jikan.moe/v4/anime';
const ITUNES_SEARCH_BASE_URL = 'https://itunes.apple.com/search';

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

interface ItunesSearchItem {
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  releaseDate?: string;
  longDescription?: string;
  shortDescription?: string;
  description?: string;
  artworkUrl100?: string;
}

interface JikanAnimeItem {
  mal_id: number;
  title?: string;
  title_japanese?: string;
  synopsis?: string;
  studios?: Array<{ name: string }>;
  images?: {
    jpg?: {
      large_image_url?: string;
      image_url?: string;
    };
  };
  aired?: {
    from?: string | null;
    to?: string | null;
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

async function fetchTmdbJson<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = getTmdbApiKey();
  if (!key) {
    throw new Error('VITE_TMDB_API_KEY is not set');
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
  return raw.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
}

/**
 * TMDB API から映画・ドラマ・アニメの実物ポスター画像・日本語概要・公開日を検索（language=ja-JP）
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

/**
 * TMDBキー未設定時の映画・ドラマ実物ポスター＆日本語概要取得（iTunes Search API JP）
 */
async function searchViaItunesMediaJp(
  category: 'movie' | 'drama',
  query: string
): Promise<MediaSearchCandidate[]> {
  const url = new URL(ITUNES_SEARCH_BASE_URL);
  url.searchParams.set('term', query);
  url.searchParams.set('country', 'jp');
  url.searchParams.set('lang', 'ja_jp');
  url.searchParams.set('media', category === 'movie' ? 'movie' : 'tvShow');
  url.searchParams.set('entity', category === 'movie' ? 'movie' : 'tvSeason');
  url.searchParams.set('limit', '12');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`メディア検索API エラー (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { results?: ItunesSearchItem[] };
  const items = data.results ?? [];

  return items.map((item, idx) => {
    const title = item.trackName || item.collectionName || '無題';
    const releaseDate = normalizeDateString(item.releaseDate);
    const year = releaseDate ? releaseDate.slice(0, 4) : '';
    const posterUrl = item.artworkUrl100
      ? item.artworkUrl100.replace(/100x100bb/i, '600x900bb')
      : '';
    const overview = stripHtmlTags(
      item.longDescription || item.shortDescription || item.description
    );
    const id = item.trackId ?? item.collectionId ?? idx;

    return {
      externalId: `itunes-${category}-${id}`,
      category,
      title,
      subtitle: item.artistName || undefined,
      posterUrl,
      releaseDate,
      endDate: '',
      year,
      overview,
      source: 'tmdb',
    };
  });
}

/**
 * TMDBキー未設定時のアニメ実物キービジュアル＆放映期間取得（Jikan API + iTunes JP 概要補完）
 */
async function searchViaJikanAnime(query: string): Promise<MediaSearchCandidate[]> {
  const url = new URL(JIKAN_ANIME_BASE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '12');
  url.searchParams.set('sfw', 'true');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`アニメ検索API エラー (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { data?: JikanAnimeItem[] };
  const items = data.data ?? [];

  return items.map((item) => {
    const title = item.title_japanese || item.title || '無題';
    const releaseDate = normalizeDateString(item.aired?.from);
    const endDate = normalizeDateString(item.aired?.to);
    const year = releaseDate ? releaseDate.slice(0, 4) : '';
    const posterUrl =
      item.images?.jpg?.large_image_url || item.images?.jpg?.image_url || '';
    const studio = item.studios?.map((s) => s.name).join(' × ');

    return {
      externalId: `jikan-anime-${item.mal_id}`,
      category: 'anime',
      title,
      subtitle: studio || item.title,
      posterUrl,
      releaseDate,
      endDate,
      year,
      overview: (item.synopsis ?? '').trim(),
      source: 'tmdb',
    };
  });
}

/**
 * Google Books API がキー未設定で HTTP 429 になった際の Apple Books JP 実物表紙・概要フォールバック
 */
async function searchViaAppleBooksJp(query: string): Promise<MediaSearchCandidate[]> {
  const url = new URL(ITUNES_SEARCH_BASE_URL);
  url.searchParams.set('term', query);
  url.searchParams.set('country', 'jp');
  url.searchParams.set('media', 'ebook');
  url.searchParams.set('limit', '12');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`書籍検索API エラー (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { results?: ItunesSearchItem[] };
  const items = data.results ?? [];

  return items.map((item, idx) => {
    const title = item.trackName || '無題の書籍';
    const releaseDate = normalizeDateString(item.releaseDate);
    const year = releaseDate ? releaseDate.slice(0, 4) : '';
    const posterUrl = item.artworkUrl100
      ? item.artworkUrl100.replace(/100x100bb/i, '600x900bb')
      : '';

    return {
      externalId: `ibooks-${item.trackId ?? idx}`,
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
    const fallbackCandidates = await searchViaAppleBooksJp(query);
    return {
      candidates: fallbackCandidates,
      provider: 'Apple Books API (実物表紙・概要)',
    };
  }
  if (!res.ok) {
    throw new Error(`Google Books API エラー (HTTP ${res.status})`);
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
 * カテゴリーとキーワードから外部APIを検索してインターネット上の実物ポスター・表紙と概要を取得
 */
export async function searchMediaCandidates(
  category: MediaCategory,
  query: string
): Promise<SearchMediaResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      candidates: [],
      providerLabel:
        category === 'novel'
          ? 'Google Books API'
          : isTmdbConfigured()
            ? 'TMDB API (ja-JP)'
            : '公開メディアAPI',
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

  // 映画・ドラマ・アニメ: VITE_TMDB_API_KEY が設定されていれば TMDB API (ja-JP) を最優先使用
  if (isTmdbConfigured()) {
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

  // TMDB APIキー未設定時でもエラーにならずインターネット上の実物ポスターと概要を取得
  try {
    if (category === 'anime') {
      const candidates = await searchViaJikanAnime(trimmed);
      return {
        candidates,
        providerLabel: 'Jikan Anime API (実物画像・放映期間)',
      };
    }
    const candidates = await searchViaItunesMediaJp(category, trimmed);
    return {
      candidates,
      providerLabel: 'iTunes Media API JP (実物ポスター・概要)',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '外部メディアAPIからの取得に失敗しました。';
    return {
      candidates: [],
      providerLabel: '外部メディアAPI',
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
        const subtitle = director ? `${director} 監督` : company || candidate.subtitle;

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
