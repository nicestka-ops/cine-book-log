import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from '../components/Icons';
import { CategoryBadge } from '../components/CategoryBadge';
import { PosterImage } from '../components/PosterImage';
import {
  CATEGORY_CONFIGS,
  CATEGORY_ORDER,
  compareMediaForRanking,
  MediaCategory,
  MediaRecord,
} from '../types/media';

interface CollectionPageProps {
  records: MediaRecord[];
  onSelectRecord: (record: MediaRecord) => void;
}

type SortKey = 'created' | 'watched' | 'rating' | 'release';

export const CollectionPage: React.FC<CollectionPageProps> = ({
  records,
  onSelectRecord,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | MediaCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('created');

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = records.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const target = `${item.title} ${item.subtitle ?? ''} ${item.overview ?? ''}`.toLowerCase();
      return target.includes(q);
    });

    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'rating':
          return compareMediaForRanking(a, b);
        case 'release':
          return (b.releaseDate || '').localeCompare(a.releaseDate || '');
        case 'watched':
          return (
            (b.watchedDate || '').localeCompare(a.watchedDate || '') ||
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        case 'created':
        default:
          return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
    });
  }, [records, selectedCategory, searchQuery, sortKey]);

  return (
    <div className="space-y-7">
      {/* ヘッダー */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-5">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
            PERSONAL GALLERY
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
            これまで見た作品一覧
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
            ポスターや表紙をタップすると、大きな画像・作品全体の概要（あらすじ）・編集・削除を開けます
          </p>
        </div>

        {/* 検索＆並び替えバー */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="タイトル・著者・概要で検索..."
              className="w-full sm:w-64 pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="検索クリア"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative inline-flex items-center">
            <SlidersHorizontal className="w-4 h-4 text-amber-500 absolute left-3.5 pointer-events-none" />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="並び替え"
              className="w-full sm:w-auto pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="created">登録日順（新しい順）</option>
              <option value="watched">視聴・読了日順</option>
              <option value="rating">評価順（星＋内部スコア）</option>
              <option value="release">公開・出版日順</option>
            </select>
          </div>
        </div>
      </div>

      {/* カテゴリーフィルター */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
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

        <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
          表示中: {filteredAndSorted.length} 件
        </span>
      </div>

      {/* ポスターグリッド */}
      {filteredAndSorted.length === 0 ? (
        <div className="py-20 text-center rounded-3xl bg-white dark:bg-zinc-900/50 border border-dashed border-slate-200 dark:border-zinc-800 space-y-2">
          <p className="text-base font-bold text-slate-700 dark:text-zinc-300">
            表示できる作品がありません
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            「新規作品追加」タブから作品を追加するか、検索条件を変更してください。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {filteredAndSorted.map((item) => (
            <article
              key={item.id}
              onClick={() => onSelectRecord(item)}
              className="group cursor-pointer flex flex-col"
            >
              <div className="relative rounded-2xl overflow-hidden shadow-md group-hover:shadow-2xl group-hover:-translate-y-1.5 transition-all duration-300 bg-zinc-900">
                <PosterImage
                  src={item.posterUrl}
                  title={item.title}
                  category={item.category}
                  imgClassName="group-hover:scale-105"
                />

                <div className="absolute top-2.5 left-2.5">
                  <CategoryBadge
                    category={item.category}
                    size="sm"
                    className="bg-black/65 text-white border-white/15"
                  />
                </div>

                <div className="absolute inset-x-0 bottom-0 pt-12 pb-3 px-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-black text-amber-400">
                      ★ {item.rating.toFixed(1)}
                    </span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/15 backdrop-blur-sm tabular-nums">
                      {item.internalScore}pt
                    </span>
                  </div>
                </div>
              </div>

              <h2 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 group-hover:text-amber-500 transition-colors leading-snug">
                {item.title}
              </h2>
              <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>
                  {item.releaseDate ? `${item.releaseDate.slice(0, 4)}年` : '日付未設定'}
                </span>
                {item.watchedDate && (
                  <span>記録 {item.watchedDate.slice(5).replace('-', '/')}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
