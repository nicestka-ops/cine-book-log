import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Edit3,
  FileText,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  X,
} from './Icons';
import {
  CATEGORY_CONFIGS,
  CATEGORY_ORDER,
  formatMediaReleasePeriod,
  MediaCategory,
  MediaRecord,
  NewMediaInput,
  ratingToDefaultScore,
} from '../types/media';
import { CategoryBadge } from './CategoryBadge';
import { PosterImage } from './PosterImage';
import { StarRating } from './StarRating';

interface MediaDetailModalProps {
  record: MediaRecord | null;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<NewMediaInput>) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}

export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  record,
  onClose,
  onUpdate,
  onDelete,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // 編集フォームState（感想欄は廃止し、作品概要 overview を保持）
  const [category, setCategory] = useState<MediaCategory>('movie');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rating, setRating] = useState(4.0);
  const [internalScore, setInternalScore] = useState(80);
  const [scoreManuallyTuned, setScoreManuallyTuned] = useState(false);
  const [overview, setOverview] = useState('');
  const [synopsis, setSynopsis] = useState('');

  useEffect(() => {
    if (record) {
      setIsEditing(false);
      setConfirmDelete(false);
      setCategory(record.category);
      setTitle(record.title);
      setSubtitle(record.subtitle ?? '');
      setPosterUrl(record.posterUrl);
      setReleaseDate(record.releaseDate);
      setEndDate(record.endDate ?? '');
      setRating(record.rating);
      setInternalScore(record.internalScore);
      setScoreManuallyTuned(true);
      setOverview(record.overview ?? '');
      setSynopsis(record.synopsis ?? '');
    }
  }, [record]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (record) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [record, onClose]);

  if (!record) return null;

  const cfg = CATEGORY_CONFIGS[isEditing ? category : record.category];
  const currentPoster = isEditing ? posterUrl : record.posterUrl;

  const handleRatingChange = (nextRating: number) => {
    setRating(nextRating);
    if (!scoreManuallyTuned) {
      setInternalScore(ratingToDefaultScore(nextRating));
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    await onUpdate(record.id, {
      category,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      posterUrl: posterUrl.trim(),
      releaseDate,
      endDate: CATEGORY_CONFIGS[category].hasAirPeriod ? endDate : '',
      rating,
      internalScore: Math.min(100, Math.max(0, Math.round(internalScore))),
      overview: overview.trim(),
      synopsis: synopsis.trim(),
    });
    setIsEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md overscroll-contain animate-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl animate-modal-spring"
        style={{ WebkitOverflowScrolling: 'touch' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 閉じるボタン */}
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 backdrop-blur-md transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 上部アンビエント背景＋正面大型ポスター表示エリア */}
        <div className="relative overflow-hidden pt-8 pb-6 px-6 flex flex-col items-center bg-slate-900 text-white">
          {currentPoster && (
            <div
              className="absolute inset-0 opacity-35 blur-3xl scale-125 pointer-events-none"
              style={{
                backgroundImage: `url("${currentPoster}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-zinc-950/60 to-zinc-950/95 pointer-events-none" />

          {/* 正面に大きく実物ポスター・表紙画像を配置 */}
          <div className="relative z-10 w-48 sm:w-60 md:w-64 shadow-2xl shadow-black/70 rounded-2xl overflow-hidden ring-1 ring-white/20">
            <PosterImage
              src={currentPoster}
              title={isEditing ? title : record.title}
              category={isEditing ? category : record.category}
            />
          </div>

          {!isEditing && (
            <div className="relative z-10 mt-5 text-center max-w-xl">
              <div className="flex items-center justify-center gap-2 mb-2">
                <CategoryBadge category={record.category} size="md" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {record.title}
              </h2>
              {record.subtitle && (
                <p className="text-sm text-zinc-300 mt-1 font-medium">{record.subtitle}</p>
              )}

              <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                <StarRating value={record.rating} readonly size="md" />
                <span className="h-4 w-px bg-white/20" />
                <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-amber-300">
                  <Award className="w-4 h-4" />
                  内部スコア {record.internalScore} / 100点
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 下部：詳細表示 または 編集フォーム */}
        <div key={isEditing ? 'edit' : 'view'} className="p-6 sm:p-8 animate-tab-enter">
          {!isEditing ? (
            <div className="space-y-6">
              {/* 公開日／放映期間／出版日 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  <Calendar className="w-4 h-4 text-amber-500" />
                  <span>{cfg.hasAirPeriod ? '地上波放映期間' : cfg.dateLabel}</span>
                </div>
                <div className="mt-1.5 text-base font-bold text-slate-900 dark:text-zinc-100">
                  {formatMediaReleasePeriod(record)}
                </div>
              </div>

              {/* 作品全体の概要 */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/70 dark:border-zinc-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-2">
                  <FileText className="w-4 h-4 text-indigo-500" />
                  <span>作品全体の概要</span>
                </div>
                {record.overview ? (
                  <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-zinc-200 whitespace-pre-wrap">
                    {record.overview}
                  </p>
                ) : (
                  <p className="text-sm text-slate-400 dark:text-zinc-500 italic">
                    この作品の概要データは登録されていません。
                  </p>
                )}
              </div>

              {/* あらすじ（ネタバレあり・1000文字程度） */}
              <div className="p-5 rounded-2xl bg-amber-500/5 dark:bg-zinc-800/40 border border-amber-500/20 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>あらすじ</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                    ネタバレあり
                  </span>
                </div>
                {record.synopsis ? (
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-zinc-200 whitespace-pre-wrap">
                    {record.synopsis}
                  </p>
                ) : (
                  <p className="text-sm text-slate-400 dark:text-zinc-500 italic">
                    あらすじデータはまだ登録されていません（「編集」から追加できます）。
                  </p>
                )}
              </div>

              {/* 操作ボタン（編集・削除） */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>削除する</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      本当に削除しますか？
                    </span>
                    <button
                      type="button"
                      onClick={() => onDelete(record.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition cursor-pointer"
                    >
                      はい、削除
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-zinc-800 text-xs font-semibold hover:opacity-80 transition cursor-pointer"
                    >
                      キャンセル
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold text-sm shadow-md shadow-amber-500/20 transition cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>情報を編集</span>
                </button>
              </div>
            </div>
          ) : (
            /* 編集フォーム */
            <form onSubmit={handleSaveEdit} className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  作品情報の編集
                </h3>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  編集をキャンセル
                </button>
              </div>

              {/* カテゴリー変更 */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-2">
                  カテゴリー
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORY_ORDER.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        category === cat
                          ? 'bg-amber-500 text-zinc-950 border-amber-500'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      {CATEGORY_CONFIGS[cat].label}
                    </button>
                  ))}
                </div>
              </div>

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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    監督・著者・制作・サブ情報
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="例：新海誠 監督 / 早川書房"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* ポスター・表紙画像URL */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>ポスター／表紙画像URL</span>
                </label>
                <input
                  type="url"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://image.tmdb.org/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* 日付フィールド */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {cfg.dateLabel}
                  </label>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                {cfg.hasAirPeriod && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                      {cfg.endDateLabel}
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}
              </div>

              {/* ☆5評価 & 内部スコア */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-2">
                    星評価（0.5刻み）
                  </label>
                  <StarRating value={rating} onChange={handleRatingChange} size="lg" />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                      同率順位付け用・内部スコア（0〜100点）
                    </label>
                    <span className="text-sm font-black text-amber-500">{internalScore} 点</span>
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
                      className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-center text-sm font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* 作品全体の概要 */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  作品全体の概要
                </label>
                <textarea
                  rows={3}
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  placeholder="APIから自動取得された作品概要が表示されます"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* あらすじ（ネタバレあり・1000文字程度） */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  あらすじ（ネタバレあり・1000文字程度）
                </label>
                <textarea
                  rows={6}
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  placeholder="ネタバレありのあらすじ（1000文字程度）"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold text-sm shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>変更を保存</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
