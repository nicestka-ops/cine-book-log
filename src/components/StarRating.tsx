import React, { useState } from 'react';
import { Minus, Plus, Star } from './Icons';

interface StarRatingProps {
  value: number;
  onChange?: (next: number) => void;
  readonly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
}

/**
 * 0.5刻み（0.5〜5.0）対応のビジュアル星評価コンポーネント
 * - 表示モード (readonly): 半分の星も正確にクリップ描画
 * - 入力モード: 星の左半分／右半分のホバー＆クリック判定に加え、スマホ操作でも確実な ±0.5 微調整ボタン付き
 */
export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  readonly = false,
  size = 'md',
  showValue = true,
}) => {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const displayValue = hoverValue !== null ? hoverValue : value;

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-5 h-5',
    lg: 'w-7 h-7 sm:w-8 sm:h-8',
  }[size];

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-xl sm:text-2xl',
  }[size];

  const handleStep = (delta: number) => {
    if (readonly || !onChange) return;
    const next = Math.min(5.0, Math.max(0.5, Math.round((value + delta) * 2) / 2));
    onChange(next);
  };

  return (
    <div className="inline-flex items-center gap-2 flex-wrap">
      <div
        className="inline-flex items-center gap-0.5"
        onMouseLeave={() => !readonly && setHoverValue(null)}
      >
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const fillRatio = Math.min(1, Math.max(0, displayValue - (starIndex - 1)));
          const fillPercent = `${Math.round(fillRatio * 100)}%`;

          if (readonly) {
            return (
              <span key={starIndex} className={`relative inline-block ${iconSizes}`}>
                <Star
                  className={`${iconSizes} text-slate-300 dark:text-zinc-700 fill-slate-200 dark:fill-zinc-800`}
                />
                {fillRatio > 0 && (
                  <span
                    className="absolute inset-y-0 left-0 overflow-hidden"
                    style={{ width: fillPercent }}
                  >
                    <Star className={`${iconSizes} text-amber-400 fill-amber-400`} />
                  </span>
                )}
              </span>
            );
          }

          const leftVal = starIndex - 0.5;
          const rightVal = starIndex;

          return (
            <div
              key={starIndex}
              className={`relative inline-block cursor-pointer transition-transform hover:scale-110 ${iconSizes}`}
            >
              <Star
                className={`${iconSizes} text-slate-300 dark:text-zinc-700 fill-slate-200 dark:fill-zinc-800`}
              />
              {fillRatio > 0 && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
                  style={{ width: fillPercent }}
                >
                  <Star className={`${iconSizes} text-amber-400 fill-amber-400 drop-shadow-sm`} />
                </span>
              )}
              {/* 左半分: x.5 */}
              <button
                type="button"
                aria-label={`星 ${leftVal}`}
                onMouseEnter={() => setHoverValue(leftVal)}
                onClick={() => onChange?.(leftVal)}
                className="absolute inset-y-0 left-0 w-1/2 z-10 focus:outline-none"
              />
              {/* 右半分: x.0 */}
              <button
                type="button"
                aria-label={`星 ${rightVal}`}
                onMouseEnter={() => setHoverValue(rightVal)}
                onClick={() => onChange?.(rightVal)}
                className="absolute inset-y-0 right-0 w-1/2 z-10 focus:outline-none"
              />
            </div>
          );
        })}
      </div>

      {showValue && (
        <span className={`font-bold tabular-nums text-amber-500 dark:text-amber-400 ${textSizes}`}>
          {displayValue.toFixed(1)}
        </span>
      )}

      {!readonly && onChange && (
        <div className="inline-flex items-center gap-1 ml-1">
          <button
            type="button"
            onClick={() => handleStep(-0.5)}
            disabled={value <= 0.5}
            aria-label="評価を0.5下げる"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 disabled:opacity-40 transition"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(0.5)}
            disabled={value >= 5.0}
            aria-label="評価を0.5上げる"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 disabled:opacity-40 transition"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
