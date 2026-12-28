import React, { useMemo, useState } from 'react';
import { ArrowDownUp, Calendar, Clock } from '../components/Icons';
import { CategoryBadge } from '../components/CategoryBadge';
import { PosterImage } from '../components/PosterImage';
import { StarRating } from '../components/StarRating';
import {
  CATEGORY_CONFIGS,
  CATEGORY_ORDER,
  formatMediaReleasePeriod,
  MediaCategory,
  MediaRecord,
} from '../types/media';

interface TimelinePageProps {
  records: MediaRecord[];
  onSelectRecord: (record: MediaRecord) => void;
}

export const TimelinePage: React.FC<TimelinePageProps> = ({ records, onSelectRecord }) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | MediaCategory>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const groupedByYear = useMemo(() => {
    const filtered = records.filter((item) =>
      selectedCategory === 'all' ? true : item.category === selectedCategory
    );

    const sorted = [...filtered].sort((a, b) => {
      const dateA = a.releaseDate || '0000-00-00';
      const dateB = b.releaseDate || '0000-00-00';
      return sortOrder === 'desc' ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
    });

    const groups: Array<{ year: string; items: MediaRecord[] }> = [];
    const map = new Map<string, MediaRecord[]>();

    for (const item of sorted) {
      const year =
        item.releaseDate && item.releaseDate.length >= 4
          ? `${item.releaseDate.slice(0, 4)}年`
          : '公開年未設定';
      if (!map.has(year)) {
        const list: MediaRecord[] = [];
        map.set(year, list);
        groups.push({ year, items: list });
      }
      map.get(year)!.push(item);
    }

    return groups;
  }, [records, selectedCategory, sortOrder]);

  return (
    <div className="space-y-8">
      {/* ページヘッダー */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-5">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
            CHRONOLOGICAL TIMELINE
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
            公開日・出版日 年表タイムライン
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
            映画の公開日、ドラマ・アニメの放映開始日、小説の出版日を年代別に振り返ります
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
          className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm font-bold text-slate-800 dark:text-zinc-100 hover:border-amber-500/50 transition shadow-sm cursor-pointer"
        >
          <ArrowDownUp className="w-4 h-4 text-amber-500" />
          <span>{sortOrder === 'desc' ? '公開が新しい順' : '公開が古い順'}</span>
        </button>
      </div>

      {/* カテゴリー絞り込みピルバー */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20'
              : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          すべて ({records.length})
        </button>
        {CATEGORY_ORDER.map((cat) => {
          const count = records.filter((r) => r.category === cat).length;
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20'
                  : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              {CATEGORY_CONFIGS[cat].shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* タイムライン本体 */}
      {groupedByYear.length === 0 ? (
        <div className="py-20 text-center rounded-3xl bg-white dark:bg-zinc-900/50 border border-dashed border-slate-200 dark:border-zinc-800">
          <p className="text-slate-500 dark:text-zinc-400 text-sm">
            登録された作品がありません。
          </p>
        </div>
      ) : (
        <div className="relative pl-5 sm:pl-8 before:content-[''] before:absolute before:top-3 before:bottom-3 before:left-2 sm:before:left-3.5 before:w-0.5 before:bg-gradient-to-b before:from-amber-500 before:via-slate-300 dark:before:via-zinc-700 before:to-transparent space-y-10">
          {groupedByYear.map((group) => (
            <section key={group.year} className="relative space-y-4">
              <div className="flex items-center gap-3">
                <span className="absolute -left-[18px] sm:-left-[24px] w-4 h-4 rounded-full bg-amber-500 ring-4 ring-slate-50 dark:ring-zinc-950 shadow" />
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  {group.year}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                  {group.items.length}作品
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {group.items.map((item) => {
                  const cfg = CATEGORY_CONFIGS[item.category];
                  return (
                    <article
                      key={item.id}
                      onClick={() => onSelectRecord(item)}
                      className="group flex gap-4 p-4 rounded-2xl bg-white dark:bg-zinc-900/85 border border-slate-200/90 dark:border-zinc-800 hover:border-amber-500/50 dark:hover:border-amber-500/40 shadow-sm hover:shadow-lg transition-all cursor-pointer"
                    >
                      <div className="w-24 sm:w-28 shrink-0 rounded-xl overflow-hidden shadow-md">
                        <PosterImage
                          src={item.posterUrl}
                          title={item.title}
                          category={item.category}
                          imgClassName="group-hover:scale-105"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <CategoryBadge category={item.category} size="sm" />
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-zinc-400">
                              <Calendar className="w-3.5 h-3.5 text-amber-500" />
                              {formatMediaReleasePeriod(item)}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors truncate">
                            {item.title}
                          </h3>

                          {item.subtitle && (
                            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                              {item.subtitle}
                            </p>
                          )}

                          {item.overview && (
                            <p className="text-xs text-slate-600 dark:text-zinc-300 line-clamp-2 pt-0.5">
                              {item.overview}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 mt-2 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <StarRating value={item.rating} readonly size="sm" />
                            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500">
                              ({item.internalScore}pt)
                            </span>
                          </div>
                          {item.watchedDate && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-500">
                              <Clock className="w-3 h-3" />
                              {cfg.watchedLabel}: {item.watchedDate.replace(/-/g, '/')}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
