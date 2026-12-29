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
} from '../components/Icons';
import { CategoryIcon } from '../components/CategoryBadge';
import { PosterImage } from '../components/PosterImage';
import { StarRating } from '../components/StarRating';
import {
  enrichSelectedCandidate,
  isTmdbConfigured,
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

interface AddMediaPageProps {
  onAddRecord: (input: NewMediaInput) => Promise<void> | void;
}

export const AddMediaPage: React.FC<AddMediaPageProps> = ({ onAddRecord }) => {
  // Step 1: カテゴリー選択
  const [category, setCategory] = useState<MediaCategory>('movie');

  // Step 2: タイトル検索＆候補リスト
  const [searchQuery, setSearchQuery] = useState('');
  const [candidates, setCandidates] = useState<MediaSearchCandidate[]>([]);
  const [providerLabel, setProviderLabel] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);

  // Step 3: 自動取得される作品情報（実物ポスターURL・概要・あらすじ・日付）
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [overview, setOverview] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showCustomImageEdit, setShowCustomImageEdit] = useState(false);

  // Step 4: 評価（0.5刻み星＋0〜100内部スコア）
  const [rating, setRating] = useState<number>(4.5);
  const [internalScore, setInternalScore] = useState<number>(90);
  const [scoreManuallyTuned, setScoreManuallyTuned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const cfg = CATEGORY_CONFIGS[category];
  const tmdbReady = isTmdbConfigured();

  // タイトル入力に応じた外部API検索（デバウンス）
  useEffect(() => {
    let cancelled = false;
    const trimmed = searchQuery.trim();

    if (!trimmed) {
      setCandidates([]);
      setSearchError(null);
      setProviderLabel(category === 'novel' ? 'Google Books API' : 'TMDB API (ja-JP)');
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
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, searchQuery]);

  const handleSelectCategory = (nextCat: MediaCategory) => {
    setCategory(nextCat);
    setSelectedCandidateId(null);
    setCandidates([]);
    setSearchError(null);
    if (!CATEGORY_CONFIGS[nextCat].hasAirPeriod) {
      setEndDate('');
    }
  };

  // 候補選択時：実物ポスター・概要・あらすじ・公開日／放映期間／出版日を自動反映
  const handleSelectCandidate = async (candidate: MediaSearchCandidate) => {
    setSelectedCandidateId(candidate.externalId);
    setTitle(candidate.title);
    setSubtitle(candidate.subtitle ?? '');
    setPosterUrl(candidate.posterUrl);
    setOverview(candidate.overview ?? '');
    setSynopsis(candidate.synopsis ?? '');
    setReleaseDate(candidate.releaseDate || '');
    setEndDate(candidate.endDate || '');

    const enriched = await enrichSelectedCandidate(candidate);
    if (enriched.externalId === candidate.externalId) {
      if (enriched.releaseDate) setReleaseDate(enriched.releaseDate);
      if (enriched.endDate) setEndDate(enriched.endDate);
      if (enriched.subtitle) setSubtitle(enriched.subtitle);
      if (enriched.overview) setOverview(enriched.overview);
      if (enriched.synopsis) setSynopsis(enriched.synopsis);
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
      await onAddRecord({
        category,
        title: finalTitle,
        subtitle: subtitle.trim() || undefined,
        posterUrl: posterUrl.trim(),
        releaseDate,
        endDate: cfg.hasAirPeriod ? endDate : '',
        rating,
        internalScore: Math.min(100, Math.max(0, Math.round(internalScore))),
        overview: overview.trim(),
        synopsis: synopsis.trim(),
        externalId: selectedCandidateId ?? undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewTitle = title.trim() || searchQuery.trim() || `${cfg.label}タイトル`;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* ヘッダー */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-5">
        <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
          NEW ARCHIVE ENTRY
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
          新規作品の追加・記録
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
          外部API（TMDB / Google Books）から実物のポスター・表紙画像と作品全体の概要（あらすじ）、公開日／放映期間／出版日を自動取得します
        </p>
      </div>

      {/* STEP 1: カテゴリー選択 */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-amber-500 text-zinc-950 text-xs font-black flex items-center justify-center">
            1
          </span>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            カテゴリーを選択
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CATEGORY_ORDER.map((cat) => {
            const itemCfg = CATEGORY_CONFIGS[cat];
            const isSelected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`flex items-center justify-center gap-2.5 p-4 rounded-2xl border text-sm sm:text-base font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-lg shadow-amber-500/25 scale-[1.02]'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-amber-500/50'
                }`}
              >
                <CategoryIcon category={cat} className="w-5 h-5" />
                <span>{itemCfg.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 2: 作品検索＆候補選択UI */}
      <section className="space-y-4 rounded-3xl p-5 sm:p-6 bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-500 text-zinc-950 text-xs font-black flex items-center justify-center">
              2
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              タイトルを検索して候補から選択
            </h2>
          </div>
          {providerLabel && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
              連携API: {providerLabel}
            </span>
          )}
        </div>

        {/* TMDB APIキー未設定時の補足（公開APIで実物ポスター検索可能） */}
        {category !== 'novel' && !tmdbReady && (
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800/70 text-[11px] text-slate-500 dark:text-zinc-400">
            現在、公開メディアAPIから実物ポスターと概要を自動検索します（環境変数に <code>VITE_TMDB_API_KEY</code> を追加すると TMDB API 日本語データへ自動切替されます）。
          </div>
        )}

        {/* 検索入力 */}
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`${cfg.label}のタイトルを入力して検索...`}
            className="w-full pl-12 pr-10 py-3.5 rounded-2xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          {isSearching && (
            <Loader2 className="w-5 h-5 text-amber-500 animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {searchError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
            {searchError}
          </div>
        )}

        {/* 検索候補リスト（実物サムネイル＋タイトル＋公開年） */}
        {searchQuery.trim() !== '' && !isSearching && candidates.length === 0 && !searchError && (
          <p className="text-xs text-slate-500 dark:text-zinc-400 py-2">
            一致する候補が見つかりませんでした。別の表記で検索するか、下のフォームから直接入力できます。
          </p>
        )}

        {candidates.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-2.5 flex items-center justify-between">
              <span>「{searchQuery.trim()}」の検索結果（クリックでポスターと概要を自動取得）</span>
              <span>{candidates.length}件</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
              {candidates.map((cand) => {
                const isChosen = selectedCandidateId === cand.externalId;
                return (
                  <button
                    key={cand.externalId}
                    type="button"
                    onClick={() => handleSelectCandidate(cand)}
                    className={`group text-left p-2.5 rounded-2xl border transition-all flex gap-3 items-center cursor-pointer ${
                      isChosen
                        ? 'bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/40'
                        : 'bg-slate-50/80 dark:bg-zinc-950/60 border-slate-200/80 dark:border-zinc-800 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="w-12 sm:w-14 shrink-0 rounded-lg overflow-hidden shadow">
                      <PosterImage
                        src={cand.posterUrl}
                        title={cand.title}
                        category={cand.category}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 leading-snug group-hover:text-amber-500 transition-colors">
                        {cand.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                        {cand.year ? `${cand.year}年` : '年情報なし'}
                      </div>
                      {cand.subtitle && (
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                          {cand.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* STEP 3 & 4: 正面大型ポスター表示 ＋ 自動反映された概要・日付・評価フォーム */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg">
          {/* 正面に大きく実物ポスター（または表紙）画像を自動表示するステージ */}
          <div className="relative py-8 px-6 flex flex-col items-center justify-center bg-zinc-950 text-white overflow-hidden">
            {posterUrl && (
              <div
                className="absolute inset-0 opacity-40 blur-3xl scale-125 transition-all duration-500 pointer-events-none"
                style={{
                  backgroundImage: `url("${posterUrl}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-zinc-950/65 to-zinc-950/95 pointer-events-none" />

            <div className="relative z-10 text-xs font-bold uppercase tracking-widest text-amber-400 mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SELECTED POSTER / COVER PREVIEW</span>
            </div>

            <div className="relative z-10 w-52 sm:w-64 md:w-72 rounded-2xl overflow-hidden shadow-2xl shadow-black/80 ring-1 ring-white/25 transition-all duration-500">
              <PosterImage
                src={posterUrl}
                title={previewTitle}
                category={category}
              />
            </div>

            <div className="relative z-10 mt-4 text-center max-w-xl">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                {title.trim() || searchQuery.trim() || '上の検索欄から作品を検索・選択してください'}
              </h3>
              {subtitle && <p className="text-xs sm:text-sm text-zinc-300 mt-1">{subtitle}</p>}
              {releaseDate && (
                <p className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-amber-300">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {cfg.hasAirPeriod
                      ? `地上波放映期間: ${releaseDate.replace(/-/g, '/')} 〜 ${
                          endDate ? endDate.replace(/-/g, '/') : ''
                        }`
                      : `${cfg.dateLabel}: ${releaseDate.replace(/-/g, '/')}`}
                  </span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCustomImageEdit((prev) => !prev)}
              className="relative z-10 mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-zinc-200 border border-white/15 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{showCustomImageEdit ? '画像URL欄を閉じる' : '画像URLを手動調整'}</span>
            </button>
          </div>

          {/* フォーム入力欄 */}
          <div className="p-6 sm:p-8 space-y-6">
            {showCustomImageEdit && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-300">
                  <ImageIcon className="w-4 h-4 text-amber-500" />
                  <span>ポスター・表紙画像URL</span>
                </label>
                <input
                  type="url"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://image.tmdb.org/t/p/w780/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            )}

            {/* 作品タイトル & サブ情報 */}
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
                  placeholder="候補を選択すると自動入力されます"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  監督・著者・制作スタジオ等
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="自動取得または任意入力"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* 自動取得された「作品全体の概要」表示・確認欄 */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-300">
                <FileText className="w-4 h-4 text-indigo-500" />
                <span>作品全体の概要 — APIから自動取得</span>
              </label>
              <textarea
                rows={3}
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                placeholder="上の検索候補から作品を選択すると、ここに作品全体の概要が自動反映されます。"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm leading-relaxed text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* 自動取得された「あらすじ（ネタバレあり・1000文字程度）」表示・確認欄 */}
            <div className="p-5 rounded-2xl bg-amber-500/5 dark:bg-zinc-800/50 border border-amber-500/20 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-300">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>あらすじ（1000文字程度）— 自動入力</span>
                </label>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                  ネタバレあり
                </span>
              </div>
              <textarea
                rows={6}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="上の検索候補から作品を選択すると、ネタバレありのあらすじ（1000文字程度）が自動入力されます。"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm leading-relaxed text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* カテゴリー別の日付自動反映フィールド */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {cfg.hasAirPeriod ? '地上波放映開始日' : cfg.dateLabel}
                </label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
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
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>

            {/* 評価の記録（0.5刻み星評価 ＋ 同率回避0〜100点内部スコア） */}
            <div className="p-5 sm:p-6 rounded-2xl bg-amber-500/5 dark:bg-zinc-800/60 border border-amber-500/25 dark:border-zinc-700 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    ☆5段階評価（0.5刻み：0.5〜5.0）
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    星の左半分／右半分をタップ、または ±ボタンで0.5単位の評価ができます
                  </p>
                </div>
                <StarRating value={rating} onChange={handleRatingChange} size="lg" />
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-zinc-700/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-500" />
                    <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-zinc-200">
                      同率順位付け用・内部スコア（0〜100点）
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {scoreManuallyTuned && (
                      <button
                        type="button"
                        onClick={() => {
                          setScoreManuallyTuned(false);
                          setInternalScore(ratingToDefaultScore(rating));
                        }}
                        className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        星評価連動値に戻す
                      </button>
                    )}
                    <span className="text-lg font-black text-amber-500 tabular-nums">
                      {internalScore} / 100点
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  同じ星評価の作品が並んだ際、この内部スコアが高い順にTOP3ランキングの順位が決まります。
                </p>

                <div className="flex items-center gap-4 pt-1">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={internalScore}
                    onChange={(e) => {
                      setScoreManuallyTuned(true);
                      setInternalScore(Number(e.target.value));
                    }}
                    className="flex-1 accent-amber-500 h-2 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={internalScore}
                    onChange={(e) => {
                      setScoreManuallyTuned(true);
                      setInternalScore(
                        Math.min(100, Math.max(0, Number(e.target.value) || 0))
                      );
                    }}
                    aria-label="内部スコア数値入力"
                    className="w-20 px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-center text-sm font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            {/* 保存ボタン */}
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={(!title.trim() && !searchQuery.trim()) || isSaving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 text-zinc-950 font-black text-base shadow-xl shadow-amber-500/25 transition cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Check className="w-5 h-5" />
                )}
                <span>クラウドに保存する</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
