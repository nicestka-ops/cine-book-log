import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  ChevronRight,
  Cloud,
  Crown,
  Loader2,
  PlusCircle,
  Sparkles,
  Trophy,
} from '../components/Icons';
import { CategoryBadge, CategoryIcon } from '../components/CategoryBadge';
import { PosterImage } from '../components/PosterImage';
import { StarRating } from '../components/StarRating';
import {
  CATEGORY_CONFIGS,
  CATEGORY_ORDER,
  compareMediaForRanking,
  formatMediaReleasePeriod,
  MediaCategory,
  MediaRecord,
  PageTab,
} from '../types/media';

interface HomePageProps {
  records: MediaRecord[];
  onSelectRecord: (record: MediaRecord) => void;
  onNavigate: (tab: PageTab) => void;
  onOpenAddModal: (category?: MediaCategory) => void;
  pendingNotionCount?: number;
  onImportNotion?: () => Promise<void> | void;
  pendingSyncCount?: number;
  onSyncExisting?: () => Promise<void> | void;
}

const RANK_STYLES: Record<
  number,
  {
    badgeBg: string;
    ring: string;
  }
> = {
  1: {
    badgeBg:
      'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-zinc-950 shadow-amber-500/40',
    ring: 'ring-2 ring-amber-400/70',
  },
  2: {
    badgeBg:
      'bg-gradient-to-r from-slate-200 via-slate-300 to-slate-400 text-zinc-950 shadow-slate-400/30',
    ring: 'ring-1 ring-slate-300/60 dark:ring-zinc-600',
  },
  3: {
    badgeBg:
      'bg-gradient-to-r from-amber-600 via-orange-700 to-amber-800 text-white shadow-orange-800/30',
    ring: 'ring-1 ring-amber-700/50',
  },
};

export const HomePage: React.FC<HomePageProps> = ({
  records,
  onSelectRecord,
  onNavigate,
  onOpenAddModal,
  pendingNotionCount = 0,
  onImportNotion,
  pendingSyncCount = 0,
  onSyncExisting,
}) => {
  const [importingNotion, setImportingNotion] = useState(false);
  const [syncingExisting, setSyncingExisting] = useState(false);

  const handleImportClick = async () => {
    if (!onImportNotion || importingNotion) return;
    setImportingNotion(true);
    try {
      await onImportNotion();
    } finally {
      setImportingNotion(false);
    }
  };

  const handleSyncClick = async () => {
    if (!onSyncExisting || syncingExisting) return;
    setSyncingExisting(true);
    try {
      await onSyncExisting();
    } finally {
      setSyncingExisting(false);
    }
  };
  // 最近登録した作品順
  const recentRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [records]);

  const [heroIndex, setHeroIndex] = useState(0);
  const heroRecord = recentRecords[heroIndex] ?? recentRecords[0] ?? null;

  // カテゴリー別TOP3集計
  const rankingsByCategory = useMemo(() => {
    const map: Record<MediaCategory, MediaRecord[]> = {
      movie: [],
      drama: [],
      anime: [],
      novel: [],
    };
    for (const cat of CATEGORY_ORDER) {
      map[cat] = records
        .filter((r) => r.category === cat)
        .sort(compareMediaForRanking)
        .slice(0, 3);
    }
    return map;
  }, [records]);

  if (records.length === 0) {
    return (
      <div className="py-20 text-center space-y-5 rounded-3xl bg-white dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 px-4">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
          <Sparkles className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">
          まだ作品が記録されていません
        </h2>
          <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
          Notionから移行した作品データを読み込むと、実物のポスター／表紙画像とともに最新作のヒーロー展示とカテゴリー別TOP3ランキングが表示されます。
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {pendingNotionCount > 0 && onImportNotion && (
            <button
              type="button"
              onClick={handleImportClick}
              disabled={importingNotion}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 transition cursor-pointer"
            >
              {importingNotion ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Cloud className="w-5 h-5" />
              )}
              <span>
                {importingNotion
                  ? 'Notionデータを移行中...'
                  : `Notion記録を一括移行する（${pendingNotionCount}件）`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenAddModal('movie')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold text-sm shadow-lg shadow-amber-500/25 transition cursor-pointer"
          >
            <PlusCircle className="w-5 h-5" />
            <span>作品を追加する</span>
          </button>
        </div>
      </div>
    );
  }

  const heroCfg = heroRecord ? CATEGORY_CONFIGS[heroRecord.category] : null;

  return (
    <div className="space-y-12">
      {pendingNotionCount > 0 && onImportNotion && (
        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Cloud className="w-4 h-4" />
              <span>Notionから読み取った未登録の作品が {pendingNotionCount} 件あります</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-300">
              実物ポスター・公開日・概要付きでそのままクラウドへ一括移行できます（重複登録はされません）。
            </p>
          </div>
          <button
            type="button"
            onClick={handleImportClick}
            disabled={importingNotion}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition cursor-pointer"
          >
            {importingNotion ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Cloud className="w-4 h-4" />
            )}
            <span>{importingNotion ? '移行中...' : `一括インポート（${pendingNotionCount}件）`}</span>
          </button>
        </div>
      )}

      {pendingSyncCount > 0 && onSyncExisting && (
        <div className="p-4 sm:p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-black text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>既存の記録 {pendingSyncCount} 件に「あらすじ（ネタバレあり）」を追加できます</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-300">
              登録済みの作品を最新フォーマット（約1000文字のあらすじ追加・視聴日削除）へ一括更新します。
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncClick}
            disabled={syncingExisting}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition cursor-pointer"
          >
            {syncingExisting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{syncingExisting ? '更新中...' : `既存データを最新化（${pendingSyncCount}件）`}</span>
          </button>
        </div>
      )}

      {/* ① 最近見た作品（ヒーローセクション） */}
      {heroRecord && heroCfg && (
        <section aria-label="最近見た作品">
          <div className="relative overflow-hidden rounded-3xl bg-zinc-950 text-white border border-slate-200/20 dark:border-zinc-800 shadow-2xl">
            {heroRecord.posterUrl && (
              <div
                className="absolute inset-0 opacity-40 blur-3xl scale-125 transition-all duration-700 pointer-events-none"
                style={{
                  backgroundImage: `url("${heroRecord.posterUrl}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-zinc-950 via-zinc-950/85 to-zinc-950/45 pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex flex-col md:flex-row items-center gap-7 md:gap-10">
              {/* 正面に大きく配置した実物ポスター／表紙画像 */}
              <div
                key={`poster-${heroRecord.id}`}
                onClick={() => onSelectRecord(heroRecord)}
                className="w-48 sm:w-56 md:w-64 lg:w-72 shrink-0 rounded-2xl overflow-hidden shadow-2xl shadow-black/80 ring-1 ring-white/25 cursor-pointer group animate-poster-pop active:scale-[0.97] transition-transform"
              >
                <PosterImage
                  src={heroRecord.posterUrl}
                  title={heroRecord.title}
                  category={heroRecord.category}
                  imgClassName="group-hover:scale-105"
                />
              </div>

              {/* 作品メタデータ＆評価＆作品概要 */}
              <div
                key={`meta-${heroRecord.id}`}
                className="flex-1 text-center md:text-left space-y-4 max-w-2xl animate-hero-swap"
              >
                <div className="inline-flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-500 text-zinc-950">
                    <Sparkles className="w-3.5 h-3.5" />
                    RECENTLY LOGGED / 最近見た作品
                  </span>
                  <CategoryBadge category={heroRecord.category} size="md" />
                </div>

                <div>
                  <h1
                    onClick={() => onSelectRecord(heroRecord)}
                    className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white hover:text-amber-300 transition cursor-pointer leading-tight"
                  >
                    {heroRecord.title}
                  </h1>
                  {heroRecord.subtitle && (
                    <p className="text-sm sm:text-base text-zinc-300 font-medium mt-1.5">
                      {heroRecord.subtitle}
                    </p>
                  )}
                </div>

                {/* 星評価 & 内部スコア */}
                <div className="inline-flex flex-wrap items-center justify-center md:justify-start gap-3 px-4 py-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                  <StarRating value={heroRecord.rating} readonly size="md" />
                  <span className="h-4 w-px bg-white/20" />
                  <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-amber-300">
                    <Award className="w-4 h-4" />
                    SCORE {heroRecord.internalScore}
                  </span>
                </div>

                {/* 公開日・放映期間 */}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-6 gap-y-2 text-xs sm:text-sm text-zinc-300">
                  <div className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-400" />
                    <span className="text-zinc-400">
                      {heroCfg.hasAirPeriod ? '放映期間:' : `${heroCfg.dateLabel}:`}
                    </span>
                    <span className="font-semibold text-white">
                      {formatMediaReleasePeriod(heroRecord)}
                    </span>
                  </div>
                </div>

                {/* 作品概要（あらすじ）抜粋 */}
                {heroRecord.overview && (
                  <p className="text-xs sm:text-sm text-zinc-300/90 line-clamp-3 leading-relaxed">
                    {heroRecord.overview}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectRecord(heroRecord)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 hover:bg-amber-400 font-bold text-sm transition-all duration-150 active:scale-95 shadow-lg cursor-pointer"
                  >
                    <span>作品詳細・あらすじを開く</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {recentRecords.length > 1 && (
                  <div className="pt-3 flex items-center justify-center md:justify-start gap-2.5">
                    <span className="text-[11px] font-semibold text-zinc-400 mr-1">
                      直近の記録:
                    </span>
                    {recentRecords.slice(0, 4).map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHeroIndex(idx)}
                        title={item.title}
                        className={`w-9 rounded-lg overflow-hidden transition-all duration-200 active:scale-90 cursor-pointer ${
                          heroIndex === idx
                            ? 'ring-2 ring-amber-400 scale-110 opacity-100'
                            : 'opacity-55 hover:opacity-90'
                        }`}
                      >
                        <PosterImage
                          src={item.posterUrl}
                          title={item.title}
                          category={item.category}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ② カテゴリー別ランキング（TOP3） */}
      <section aria-label="カテゴリー別ランキング TOP3" className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-500 font-bold text-xs uppercase tracking-wider mb-1">
              <Trophy className="w-4 h-4" />
              <span>CATEGORY RANKINGS</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              カテゴリー別マイベスト TOP3
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            ☆0.5刻み評価 ＋ 内部スコア（100点満点）から自動集計
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {CATEGORY_ORDER.map((cat) => {
            const cfg = CATEGORY_CONFIGS[cat];
            const topItems = rankingsByCategory[cat];

            return (
              <div
                key={cat}
                className="rounded-3xl p-5 sm:p-6 bg-white dark:bg-zinc-900/75 border border-slate-200/90 dark:border-zinc-800/90 shadow-sm"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border ${cfg.accentBg} ${cfg.accentText} ${cfg.accentBorder}`}
                    >
                      <CategoryIcon category={cat} className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                      {cfg.label} TOP3
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('collection')}
                    className="text-xs font-bold text-slate-500 dark:text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>一覧を見る</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {topItems.length === 0 ? (
                  <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800">
                    <p className="text-sm text-slate-400 dark:text-zinc-500">
                      {cfg.label}の記録がまだありません
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3 sm:gap-4">
                    {topItems.map((item, idx) => {
                      const rank = idx + 1;
                      const rankStyle = RANK_STYLES[rank];

                      return (
                        <article
                          key={item.id}
                          onClick={() => onSelectRecord(item)}
                          className="group cursor-pointer flex flex-col active:scale-[0.97] transition-transform"
                        >
                          <div
                            className={`relative rounded-2xl overflow-hidden shadow-md group-hover:shadow-xl transition-all duration-300 group-hover:-translate-y-1 ${rankStyle.ring}`}
                          >
                            <PosterImage
                              src={item.posterUrl}
                              title={item.title}
                              category={item.category}
                              imgClassName="group-hover:scale-105"
                            />

                            <div
                              className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-black shadow-lg ${rankStyle.badgeBg}`}
                            >
                              {rank === 1 && <Crown className="w-3.5 h-3.5" />}
                              <span>{rank}位</span>
                            </div>

                            <div className="absolute inset-x-0 bottom-0 pt-10 pb-2.5 px-2.5 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-white">
                              <div className="flex items-center justify-between gap-1 text-xs font-bold">
                                <span className="text-amber-400 flex items-center gap-0.5">
                                  ★ {item.rating.toFixed(1)}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 backdrop-blur-sm text-zinc-100 tabular-nums">
                                  {item.internalScore}pt
                                </span>
                              </div>
                            </div>
                          </div>

                          <h4 className="mt-2.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 group-hover:text-amber-500 transition-colors leading-snug">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                            {item.releaseDate ? `${item.releaseDate.slice(0, 4)}年` : '年未設定'}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ③ 作品を追加（ランキングや最近見た作品と被らない独立セクション） */}
      <section aria-label="新しい作品を追加" className="pt-2">
        <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-500">
              <PlusCircle className="w-4 h-4" />
              <span>ADD NEW ARCHIVE</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              新しい作品を記録する
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              タイトルを検索するだけで、実物ポスター・公開日・概要・ネタバレありあらすじを自動取得して保存します。
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAddModal('movie')}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-95 cursor-pointer"
          >
            <PlusCircle className="w-5 h-5" />
            <span>作品を追加する</span>
          </button>
        </div>
      </section>
    </div>
  );
};
