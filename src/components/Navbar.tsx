import React from 'react';
import {
  CalendarClock,
  Clapperboard,
  Cloud,
  Home,
  LayoutGrid,
  LogOut,
  Moon,
  PlusCircle,
  Sun,
} from './Icons';
import { PageTab, ThemeMode } from '../types/media';

export interface AuthUserInfo {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isPreview?: boolean;
}

interface NavbarProps {
  activeTab: PageTab;
  onSelectTab: (tab: PageTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  totalCount: number;
  user: AuthUserInfo;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  id: PageTab;
  label: string;
  mobileLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'ホーム', mobileLabel: 'ホーム', icon: Home },
  { id: 'timeline', label: '公開日（年表）', mobileLabel: '公開日年表', icon: CalendarClock },
  { id: 'collection', label: '見た作品一覧', mobileLabel: '作品一覧', icon: LayoutGrid },
  { id: 'add', label: '新規作品追加', mobileLabel: '作品追加', icon: PlusCircle },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  totalCount,
  user,
  onSignOut,
}) => {
  return (
    <>
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* ブランドロゴ */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 text-left group shrink-0 focus:outline-none cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none">
                CINE &amp; BOOK <span className="text-amber-500">LOG</span>
              </div>
              <div className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400 font-medium mt-0.5 flex items-center gap-1.5">
                <span>{totalCount}作品</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Cloud className="w-3 h-3" />
                  {user.isPreview ? 'プレビュー' : 'クラウド同期中'}
                </span>
              </div>
            </div>
          </button>

          {/* PC用ナビゲーションタブ */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/90 dark:bg-zinc-900/90 p-1 rounded-2xl border border-slate-200/70 dark:border-zinc-800">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm ring-1 ring-slate-200/60 dark:ring-zinc-700'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-amber-500 dark:text-amber-400' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 右側アクション: テーマ切替 & Googleアカウントメニュー */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
              title={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-900/80 text-slate-700 dark:text-zinc-200 hover:bg-slate-200/80 dark:hover:bg-zinc-800 whitespace-nowrap transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-semibold hidden lg:inline">ライト</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-semibold hidden lg:inline">ダーク</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-zinc-800">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'User'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full ring-1 ring-slate-300 dark:ring-zinc-700 object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center justify-center">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}

              <button
                type="button"
                onClick={onSignOut}
                title={user.isPreview ? 'ログイン画面へ戻る' : 'ログアウト'}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-rose-500 whitespace-nowrap transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {user.isPreview ? '終了' : 'ログアウト'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* スマートフォン・タブレット用 固定ボトムタブバー */}
      <nav
        aria-label="モバイルナビゲーション"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/90 dark:border-zinc-800/90 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'scale-110 transition-transform' : ''}`} />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
