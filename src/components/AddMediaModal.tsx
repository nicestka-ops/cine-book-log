import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Edit3,
  FileText,
  Image as ImageIcon,
  Loader2,
  Search,
  Sparkles,
  X,
} from './Icons';
import { CategoryIcon } from './CategoryBadge';
import { PosterImage } from './PosterImage';
import { StarRating } from './StarRating';
import {
  enrichSelectedCandidate,
  searchMediaCandidates,
} from '../services/mediaApi';
import {
  CATEGORY_CONFIGS,
  CATEGORY_ORDER,
  MediaCategory,
  MediaSearchCandidate,
  NewMediaInput,
  ratingToDefaultScore,
} from '../types/media';

interface AddMediaModalProps {
  isOpen: boolean;
  initialCategory?: MediaCategory;
  onClose: () => void;
  onAddRecord: (input: NewMediaInput) => Promise<void> | void;
}

export const AddMediaModal: React.FC<AddMediaModalProps> = ({
  isOpen,
  initialCategory = 'movie',
  onClose,
  onAddRecord,
}) => {
  const [category, setCategory] = useState<MediaCategory>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [candidates, setCandidates] = useState<MediaSearchCandidate[]>([]);
  const [providerLabel, setProviderLabel] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [overview, setOverview] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showCustomImageEdit, setShowCustomImageEdit] = useState(false);

  const [rating, setRating] = useState<number>(4.5);
  const [internalScore, setInternalScore] = useState<number>(90);
  const [scoreManuallyTuned, setScoreManuallyTuned] = useState(false);
  const [isEnrichingSynopsis, setIsEnrichingSynopsis] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory);
      setSearchQuery('');
      setCandidates([]);
      setSearchError(null);
      setSelectedCandidateId(null);
      setTitle('');
      setSubtitle('');
      setPosterUrl('');
      setOverview('');
      setSynopsis('');
      setReleaseDate('');
      setEndDate('');
      setShowCustomImageEdit(false);
      setRating(4.5);
      setInternalScore(90);
      setScoreManuallyTuned(false);
    }
  }, [isOpen, initialCategory]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const trimmed = searchQuery.trim();

    if (!trimmed) {
      setCandidates([]);
      setSearchError(null);
      setProviderLabel(category === 'novel' ? 'Google Books API' : 'メディア検索API');
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      const result = await searchMediaCandidates(category, trimmed);
      if (!cancelled) {
        setCandidates(result.candidates);
        setProviderLabel(result.providerLabel);
        setSearchError(result.errorMessage ?? null);
        setIsSearching(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, category, searchQuery]);

  if (!isOpen) return null;

  const cfg = CATEGORY_CONFIGS[category];

  const handleSelectCategory = (nextCat: MediaCategory) => {
    setCategory(nextCat);
    setSelectedCandidateId(null);
    setCandidates([]);
    setSearchError(null);
    if (!CATEGORY_CONFIGS[nextCat].hasAirPeriod) {
      setEndDate('');
    }
  };

  const handleSelectCandidate = async (candidate: MediaSearchCandidate) => {
    setSelectedCandidateId(candidate.externalId);
    setTitle(candidate.title);
    setSubtitle(candidate.subtitle ?? '');
    setPosterUrl(candidate.posterUrl);
    setOverview(candidate.overview ?? '');
    setSynopsis(candidate.synopsis ?? '');
    setReleaseDate(candidate.releaseDate || '');
    setEndDate(candidate.endDate || '');

    setIsEnrichingSynopsis(true);
    try {
      const enriched = await enrichSelectedCandidate(candidate);
      if (enriched.externalId === candidate.externalId) {
        if (enriched.releaseDate) setReleaseDate(enriched.releaseDate);
        if (enriched.endDate) setEndDate(enriched.endDate);
        if (enriched.subtitle) setSubtitle(enriched.subtitle);
        if (enriched.overview) setOverview(enriched.overview);
        if (enriched.synopsis) setSynopsis(enriched.synopsis);
      }
    } finally {
      setIsEnrichingSynopsis(false);
    }
  };

  const handleRatingChange = (nextRating: number) => {
    setRating(nextRating);
    if (!scoreManuallyTuned) {
      setInternalScore(ratingToDefaultScore(nextRating));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || searchQuery.trim();
    if (!finalTitle || isSaving) return;

    setIsSaving(true);
    try {
      let finalOverview = overview.trim();
      let finalSynopsis = synopsis.trim();

      // 概要またはあらすじが未取得のまま保存された場合も、保存と同時に自動取得する
      if (!finalSynopsis || !finalOverview) {
        try {
          const res = await fetch(
            `/api/search?category=synopsis&q=${encodeURIComponent(finalTitle)}&mediaCategory=${encodeURIComponent(category)}`
          );
          if (res.ok) {
            const data = (await res.json()) as { overview?: string; synopsis?: string };
            if (!finalOverview && data.overview) finalOverview = data.overview;
            if (!finalSynopsis && data.synopsis) finalSynopsis = data.synopsis;
          }
        } catch {
          // ignore network fallback error
        }
      }

      await onAddRecord({
        category,
        title: finalTitle,
        subtitle: subtitle.trim() || undefined,
        posterUrl: posterUrl.trim(),
        releaseDate,
        endDate: cfg.hasAirPeriod ? endDate : '',
        rating,
        internalScore: Math.min(100, Math.max(0, Math.round(internalScore))),
        overview: finalOverview,
        synopsis: finalSynopsis,
        externalId: selectedCandidateId ?? undefined,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const previewTitle = title.trim() || searchQuery.trim() || `${cfg.label}タイトル`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md overscroll-contain animate-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl animate-modal-spring"
        style={{ WebkitOverflowScrolling: 'touch' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="sticky top-4 float-right mr-4 z-20 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-5 sm:p-8 space-y-6">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
              NEW ARCHIVE ENTRY
            </span>
            <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white mt-0.5">
              作品を追加・記録
            </h2>
          </div>

          {/* 1. カテゴリー選択 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CATEGORY_ORDER.map((cat) => {
              const itemCfg = CATEGORY_CONFIGS[cat];
              const isSelected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-md shadow-amber-500/20'
                      : 'bg-slate-50 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700 hover:border-amber-500/50'
                  }`}
                >
                  <CategoryIcon category={cat} className="w-4 h-4" />
                  <span>{itemCfg.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2. 検索バー＆候補リスト */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                タイトルで検索して自動入力
              </span>
              {providerLabel && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                  {providerLabel}
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`${cfg.label}のタイトルを入力...`}
                className="w-full pl-10 pr-10 py-3 rounded-2xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              {isSearching && (
                <Loader2 className="w-4 h-4 text-amber-500 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
              )}
            </div>

            {searchError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                {searchError}
              </div>
            )}

            {candidates.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto overscroll-contain pr-1">
                {candidates.map((cand) => {
                  const isChosen = selectedCandidateId === cand.externalId;
                  return (
                    <button
                      key={cand.externalId}
                      type="button"
                      onClick={() => handleSelectCandidate(cand)}
                      className={`group text-left p-2 rounded-2xl border transition-all flex gap-2.5 items-center cursor-pointer ${
                        isChosen
                          ? 'bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/40'
                          : 'bg-slate-50/80 dark:bg-zinc-950/60 border-slate-200/80 dark:border-zinc-800 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="w-11 shrink-0 rounded-lg overflow-hidden shadow">
                        <PosterImage
                          src={cand.posterUrl}
                          title={cand.title}
                          category={cand.category}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 leading-snug group-hover:text-amber-500">
                          {cand.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          {cand.year ? `${cand.year}年` : '年情報なし'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. フォーム */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* プレビュー */}
            <div className="rounded-2xl p-5 bg-zinc-950 text-white flex flex-col sm:flex-row items-center gap-5">
              <div className="w-28 sm:w-32 shrink-0 rounded-xl overflow-hidden shadow-lg ring-1 ring-white/20">
                <PosterImage src={posterUrl} title={previewTitle} category={category} />
              </div>
              <div className="flex-1 text-center sm:text-left space-y-1.5">
                <h3 className="text-lg font-black text-white">
                  {title.trim() || searchQuery.trim() || '検索候補から選択するかタイトルを入力'}
                </h3>
                {subtitle && <p className="text-xs text-zinc-300">{subtitle}</p>}
                {releaseDate && (
                  <p className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-amber-300">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {cfg.hasAirPeriod
                        ? `${releaseDate.replace(/-/g, '/')} 〜 ${endDate ? endDate.replace(/-/g, '/') : ''}`
                        : `${cfg.dateLabel}: ${releaseDate.replace(/-/g, '/')}`}
                    </span>
                  </p>
                )}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowCustomImageEdit((p) => !p)}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-amber-300 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{showCustomImageEdit ? '画像URLを閉じる' : '画像URLを手動調整'}</span>
                  </button>
                </div>
              </div>
            </div>

            {showCustomImageEdit && (
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>ポスター／表紙画像URL</span>
                </label>
                <input
                  type="url"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  作品タイトル *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="作品タイトル"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  監督・著者・制作等
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="任意入力"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {cfg.hasAirPeriod ? '地上波放映開始日' : cfg.dateLabel}
                </label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              {cfg.hasAirPeriod && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    地上波放映終了日
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>

            {/* 作品概要 & ネタバレありあらすじ */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                <span>作品全体の概要</span>
              </label>
              <textarea
                rows={2}
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                placeholder="作品全体の概要（自動入力）"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-zinc-400">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>あらすじ（1000文字程度）</span>
                  {isEnrichingSynopsis && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber-500 font-semibold">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      自動取得中...
                    </span>
                  )}
                </label>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  ネタバレあり
                </span>
              </div>
              <textarea
                rows={4}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="ネタバレありのあらすじ（自動入力）"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* 評価 */}
            <div className="p-4 rounded-2xl bg-amber-500/5 dark:bg-zinc-800/60 border border-amber-500/25 dark:border-zinc-700 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  ☆5段階評価（0.5刻み）
                </span>
                <StarRating value={rating} onChange={handleRatingChange} size="lg" />
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-700/80 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-300">
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    <span>内部スコア（0〜100点）</span>
                  </span>
                  <span className="text-sm font-black text-amber-500 tabular-nums">
                    {internalScore} 点
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={internalScore}
                    onChange={(e) => {
                      setScoreManuallyTuned(true);
                      setInternalScore(Number(e.target.value));
                    }}
                    className="flex-1 accent-amber-500 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={internalScore}
                    onChange={(e) => {
                      setScoreManuallyTuned(true);
                      setInternalScore(Math.min(100, Math.max(0, Number(e.target.value) || 0)));
                    }}
                    className="w-16 px-2 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-center text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={(!title.trim() && !searchQuery.trim()) || isSaving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-zinc-950 font-black text-sm shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>クラウドに保存</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
