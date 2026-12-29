import React, { useState } from 'react';
import { AlertCircle, Clapperboard, Cloud, Loader2, Moon, Sun } from './Icons';
import { ThemeMode } from '../types/media';

interface LoginScreenProps {
  isFirebaseConfigured: boolean;
  onGoogleLogin: () => Promise<void>;
  onEnterPreviewMode: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  isFirebaseConfigured,
  onGoogleLogin,
  onEnterPreviewMode,
  theme,
  onToggleTheme,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Googleログインに失敗しました。設定を確認してください。';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors">
      {/* 上部バー */}
      <header className="pt-[env(safe-area-inset-top)] max-w-6xl w-full mx-auto px-4 sm:px-6 min-h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-amber-500/20">
            <Clapperboard className="w-5 h-5" />
          </div>
          <span className="text-base sm:text-lg font-black tracking-tight">
            CINE &amp; BOOK <span className="text-amber-500">LOG</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>ライト</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-indigo-600" />
              <span>ダーク</span>
            </>
          )}
        </button>
      </header>

      {/* メインカード */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-3xl p-7 sm:p-10 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl space-y-6">
          <div className="space-y-3 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold">
              <Cloud className="w-3.5 h-3.5" />
              <span>スマホ・iPad・PC リアルタイムクラウド同期</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              映画・ドラマ・アニメ・小説
              <br />
              クラウド記録アーカイブ
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
              Googleアカウントでログインすると、実物ポスター画像・作品概要・ランキング・公開日年表がすべての端末でリアルタイムに同期されます。
            </p>
          </div>

          {isFirebaseConfigured ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-95 disabled:opacity-50 font-bold text-sm sm:text-base shadow-xl transition cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.14 15.56 0 12 0 7.31 0 3.25 2.69 1.28 6.61l4.39 3.41C6.71 7.16 9.14 5.04 12 5.04z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l4.26 3.3c2.49-2.3 3.16-5.69 3.16-9.12z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.67 14.02c-.24-.71-.38-1.47-.38-2.26s.14-1.55.38-2.26L1.28 6.09C.47 7.87 0 9.87 0 12s.47 4.13 1.28 5.91l4.39-3.89z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.97-1.07 7.96-2.91l-4.26-3.3c-1.08.73-2.47 1.17-3.7 1.17-2.86 0-5.29-1.93-6.16-4.53l-4.39 3.39C3.42 21.49 7.42 24 12 24z"
                    />
                  </svg>
                )}
                <span>Googleアカウントでログイン</span>
              </button>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Firebase 環境変数（.env）が未設定です</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                  GoogleログインとFirestoreクラウド同期を有効にするには、プロジェクト直下の{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 font-mono">
                    .env
                  </code>{' '}
                  （本番環境ではVercelのEnvironment Variables）に{' '}
                  <code className="font-mono">VITE_FIREBASE_*</code> と{' '}
                  <code className="font-mono">VITE_TMDB_API_KEY</code> を設定してください。
                </p>
              </div>

              <button
                type="button"
                onClick={onEnterPreviewMode}
                className="w-full px-5 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
              >
                環境変数設定前のUIプレビューを確認する（一時表示モード）
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
