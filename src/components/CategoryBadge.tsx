import React from 'react';
import { BookOpen, Film, Sparkles, Tv } from './Icons';
import { CATEGORY_CONFIGS, MediaCategory } from '../types/media';

interface CategoryBadgeProps {
  category: MediaCategory;
  size?: 'sm' | 'md';
  className?: string;
}

export const CategoryIcon: React.FC<{ category: MediaCategory; className?: string }> = ({
  category,
  className = 'w-3.5 h-3.5',
}) => {
  switch (category) {
    case 'movie':
      return <Film className={className} />;
    case 'drama':
      return <Tv className={className} />;
    case 'anime':
      return <Sparkles className={className} />;
    case 'novel':
      return <BookOpen className={className} />;
  }
};

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  size = 'sm',
  className = '',
}) => {
  const cfg = CATEGORY_CONFIGS[category];
  const sizeClasses =
    size === 'sm' ? 'px-2.5 py-0.5 text-xs gap-1' : 'px-3 py-1 text-xs sm:text-sm gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border backdrop-blur-md ${cfg.accentBg} ${cfg.accentText} ${cfg.accentBorder} ${sizeClasses} ${className}`}
    >
      <CategoryIcon category={category} className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>{cfg.shortLabel}</span>
    </span>
  );
};
