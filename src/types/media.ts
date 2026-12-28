export type MediaCategory = 'movie' | 'drama' | 'anime' | 'novel';

export type PageTab = 'home' | 'timeline' | 'collection' | 'add';

export type ThemeMode = 'dark' | 'light';

export interface MediaRecord {
  id: string;
  category: MediaCategory;
  title: string;
  subtitle?: string; // 監督・著者・制作スタジオ・出版社など
  posterUrl: string; // TMDB / Google Books から取得した実物ポスター・表紙画像URL
  /**
   * 映画: 公開日 (YYYY-MM-DD)
   * ドラマ・アニメ: 地上波放映開始日 (YYYY-MM-DD)
   * 小説等: 出版日・発売日 (YYYY-MM-DD)
   */
  releaseDate: string;
  /**
   * ドラマ・アニメのみ: 地上波放映終了日 (YYYY-MM-DD, 放送中や単発の場合は空文字可)
   */
  endDate?: string;
  /**
   * ☆5段階評価 (0.5〜5.0, 0.5刻み)
   */
  rating: number;
  /**
   * 同率順位付け用の内部スコア (0〜100点)
   */
  internalScore: number;
  /**
   * 視聴日／読了日 (YYYY-MM-DD)
   */
  watchedDate: string;
  /**
   * 外部APIから自動取得した作品全体の概要（あらすじ）
   */
  overview: string;
  externalId?: string;
  createdAt: string;
  updatedAt: string;
}

export type NewMediaInput = Omit<MediaRecord, 'id' | 'createdAt' | 'updatedAt'>;

export interface MediaSearchCandidate {
  externalId: string;
  category: MediaCategory;
  title: string;
  subtitle?: string;
  posterUrl: string;
  releaseDate: string;
  endDate?: string;
  year: string;
  overview: string;
  source: 'tmdb' | 'google_books';
}

export interface CategoryConfig {
  id: MediaCategory;
  label: string;
  shortLabel: string;
  dateLabel: string;
  endDateLabel?: string;
  watchedLabel: string;
  hasAirPeriod: boolean;
  accentText: string;
  accentBg: string;
  accentBorder: string;
}

export const CATEGORY_CONFIGS: Record<MediaCategory, CategoryConfig> = {
  movie: {
    id: 'movie',
    label: '映画',
    shortLabel: '映画',
    dateLabel: '公開日',
    watchedLabel: '視聴日',
    hasAirPeriod: false,
    accentText: 'text-amber-600 dark:text-amber-400',
    accentBg: 'bg-amber-500/15 dark:bg-amber-400/15',
    accentBorder: 'border-amber-500/30 dark:border-amber-400/30',
  },
  drama: {
    id: 'drama',
    label: 'ドラマ',
    shortLabel: 'ドラマ',
    dateLabel: '放映開始日',
    endDateLabel: '放映終了日',
    watchedLabel: '視聴日',
    hasAirPeriod: true,
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBg: 'bg-rose-500/15 dark:bg-rose-400/15',
    accentBorder: 'border-rose-500/30 dark:border-rose-400/30',
  },
  anime: {
    id: 'anime',
    label: 'アニメ',
    shortLabel: 'アニメ',
    dateLabel: '放映開始日',
    endDateLabel: '放映終了日',
    watchedLabel: '視聴日',
    hasAirPeriod: true,
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-500/15 dark:bg-indigo-400/15',
    accentBorder: 'border-indigo-500/30 dark:border-indigo-400/30',
  },
  novel: {
    id: 'novel',
    label: '小説・書籍等',
    shortLabel: '小説等',
    dateLabel: '出版日（発売日）',
    watchedLabel: '読了日',
    hasAirPeriod: false,
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBg: 'bg-emerald-500/15 dark:bg-emerald-400/15',
    accentBorder: 'border-emerald-500/30 dark:border-emerald-400/30',
  },
};

export const CATEGORY_ORDER: MediaCategory[] = ['movie', 'drama', 'anime', 'novel'];

/**
 * ☆評価 (0.5〜5.0) に連動するデフォルト内部スコア (0〜100)
 */
export function ratingToDefaultScore(rating: number): number {
  const clamped = Math.min(5, Math.max(0.5, rating));
  return Math.round(clamped * 20);
}

/**
 * ランキング集計用の比較関数
 * 1. 星評価 (rating) 降順
 * 2. 内部スコア (internalScore) 降順
 * 3. 視聴・読了日 (watchedDate) 新しい順
 * 4. 登録日時 (createdAt) 新しい順
 */
export function compareMediaForRanking(a: MediaRecord, b: MediaRecord): number {
  if (b.rating !== a.rating) {
    return b.rating - a.rating;
  }
  if (b.internalScore !== a.internalScore) {
    return b.internalScore - a.internalScore;
  }
  const watchedCmp = (b.watchedDate || '').localeCompare(a.watchedDate || '');
  if (watchedCmp !== 0) {
    return watchedCmp;
  }
  return (b.createdAt || '').localeCompare(a.createdAt || '');
}

/**
 * カテゴリーに応じた公開日／放映期間／出版日のフォーマット表示
 */
export function formatMediaReleasePeriod(
  item: Pick<MediaRecord, 'category' | 'releaseDate' | 'endDate'>
): string {
  const formatSingle = (d?: string) => {
    if (!d) return '未設定';
    return d.replace(/-/g, '/');
  };

  if (CATEGORY_CONFIGS[item.category].hasAirPeriod) {
    const start = formatSingle(item.releaseDate);
    if (item.endDate && item.endDate.trim() !== '') {
      return `${start} 〜 ${formatSingle(item.endDate)}`;
    }
    return item.releaseDate ? `${start} 〜` : '未設定';
  }

  return formatSingle(item.releaseDate);
}
