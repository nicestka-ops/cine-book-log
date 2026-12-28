import React, { useEffect, useState } from 'react';
import { MediaCategory } from '../types/media';
import { CategoryIcon } from './CategoryBadge';

interface PosterImageProps {
  src?: string;
  title: string;
  category: MediaCategory;
  className?: string;
  imgClassName?: string;
  alt?: string;
}

/**
 * 外部API（TMDB / Google Books）から取得した実物ポスター・表紙画像を表示するコンポーネント
 * 画像生成は一切行わず、URL未取得・読み込み失敗時はシンプルなプレースホルダーを表示する
 */
export const PosterImage: React.FC<PosterImageProps> = ({
  src,
  title,
  category,
  className = '',
  imgClassName = '',
  alt,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const hasValidImage = Boolean(src && src.trim() !== '' && !hasError);

  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden bg-slate-200 dark:bg-zinc-900 select-none ${className}`}
    >
      {hasValidImage ? (
        <img
          src={src}
          alt={alt ?? `${title} のポスター・表紙`}
          onError={() => setHasError(true)}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-500 ${imgClassName}`}
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-slate-100 dark:bg-zinc-900 text-slate-400 dark:text-zinc-500">
          <CategoryIcon category={category} className="w-8 h-8 mb-2 opacity-60" />
          <span className="text-[10px] font-bold uppercase tracking-widest opacity-75">
            NO IMAGE
          </span>
          <span className="mt-1.5 text-xs font-bold text-slate-600 dark:text-zinc-300 line-clamp-3">
            {title || '作品画像'}
          </span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10 dark:ring-white/15 rounded-[inherit]" />
    </div>
  );
};
