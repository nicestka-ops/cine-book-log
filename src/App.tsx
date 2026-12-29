import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CheckCircle2, Loader2 } from './components/Icons';
import { LoginScreen } from './components/LoginScreen';
import { AddMediaModal } from './components/AddMediaModal';
import { MediaDetailModal } from './components/MediaDetailModal';
import { AuthUserInfo, Navbar } from './components/Navbar';
import { CollectionPage } from './pages/CollectionPage';
import { HomePage } from './pages/HomePage';
import { TimelinePage } from './pages/TimelinePage';
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
} from './services/firebase';
import {
  createUserRecord,
  deleteUserRecord,
  importUserRecordsBatch,
  loadThemePreference,
  saveThemePreference,
  subscribeUserRecords,
  syncExistingRecordsBatch,
  updateUserRecord,
} from './services/storage';
import { NOTION_MIGRATION_RECORDS } from './data/notionMigration';
import { MediaCategory, MediaRecord, NewMediaInput, PageTab, ThemeMode } from './types/media';

export const App: React.FC = () => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [previewMode, setPreviewMode] = useState<boolean>(false);

  const [records, setRecords] = useState<MediaRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<PageTab>('home');
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalCategory, setAddModalCategory] = useState<MediaCategory>('movie');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // ダーク／ライトモード反映
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Firebase Auth ログイン状態の監視
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // ログイン済みGoogleアカウントの Cloud Firestore リアルタイム同期購読
  useEffect(() => {
    if (!firebaseUser) {
      if (!previewMode) {
        setRecords([]);
      }
      setRecordsLoading(false);
      return;
    }

    setRecordsLoading(true);
    const unsub = subscribeUserRecords(
      firebaseUser.uid,
      (nextRecords) => {
        setRecords(nextRecords);
        setRecordsLoading(false);
      },
      (err) => {
        console.error(err);
        setRecordsLoading(false);
        setToastMessage('クラウド同期エラーが発生しました。Firestoreルールを確認してください。');
      }
    );

    return () => unsub();
  }, [firebaseUser, previewMode]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3400);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSelectTab = (tab: PageTab) => {
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };

  const handleAddRecord = async (input: NewMediaInput) => {
    if (firebaseUser) {
      await createUserRecord(firebaseUser.uid, input);
      showToast(`「${input.title}」をクラウドに保存しました！`);
      return;
    }

    if (previewMode) {
      const now = new Date().toISOString();
      const temp: MediaRecord = {
        ...input,
        id: `preview-${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };
      setRecords((prev) => [temp, ...prev]);
      showToast(`「${input.title}」を追加しました（プレビュー表示）`);
    }
  };

  const handleUpdateRecord = async (id: string, patch: Partial<NewMediaInput>) => {
    if (firebaseUser) {
      await updateUserRecord(firebaseUser.uid, id, patch);
      showToast('クラウド上の作品情報を更新しました');
      return;
    }

    if (previewMode) {
      const now = new Date().toISOString();
      setRecords((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: now } : item))
      );
      showToast('作品情報を更新しました（プレビュー表示）');
    }
  };

  const handleDeleteRecord = async (id: string) => {
    const target = records.find((r) => r.id === id);
    if (firebaseUser) {
      await deleteUserRecord(firebaseUser.uid, id);
      setSelectedRecordId(null);
      if (target) showToast(`「${target.title}」を削除しました`);
      return;
    }

    if (previewMode) {
      setRecords((prev) => prev.filter((item) => item.id !== id));
      setSelectedRecordId(null);
      if (target) showToast(`「${target.title}」を削除しました`);
    }
  };

  const handleSignOut = async () => {
    if (previewMode) {
      setPreviewMode(false);
      setRecords([]);
      return;
    }
    await signOutUser();
    setSelectedRecordId(null);
  };

  const pendingNotionRecords = NOTION_MIGRATION_RECORDS.filter(
    (n) => !records.some((r) => r.category === n.category && r.title === n.title)
  );

  // 既に登録済みの作品で「あらすじ(synopsis)」が未設定・重複・または最新データと異なるものを抽出
  const pendingSyncRecords = records.filter((r) => {
    if (!r.synopsis || r.synopsis.trim() === '') return true;
    if (r.overview && r.synopsis.trim() === r.overview.trim()) return true;
    const matched = NOTION_MIGRATION_RECORDS.find(
      (n) => n.category === r.category && n.title === r.title
    );
    if (matched && matched.synopsis && matched.synopsis !== r.synopsis) return true;
    return false;
  });

  const handleImportNotion = async () => {
    if (pendingNotionRecords.length === 0) return;
    if (firebaseUser) {
      const count = await importUserRecordsBatch(firebaseUser.uid, pendingNotionRecords);
      showToast(`Notionから${count}件の作品記録をクラウドへ移行しました！`);
      return;
    }
    if (previewMode) {
      const baseTime = Date.now();
      const added: MediaRecord[] = pendingNotionRecords.map((input, idx) => {
        const ts = new Date(baseTime - idx * 1000).toISOString();
        return {
          ...input,
          id: `notion-preview-${idx}-${baseTime}`,
          createdAt: ts,
          updatedAt: ts,
        };
      });
      setRecords((prev) => [...added, ...prev]);
      showToast(`Notionから${added.length}件の作品を取り込みました（プレビュー）`);
    }
  };

  const handleSyncExisting = async () => {
    if (pendingSyncRecords.length === 0) return;

    const updates: Array<{ id: string; patch: Partial<NewMediaInput> }> = [];
    for (const rec of pendingSyncRecords) {
      const matched = NOTION_MIGRATION_RECORDS.find(
        (n) => n.category === rec.category && n.title === rec.title
      );
      if (matched) {
        updates.push({
          id: rec.id,
          patch: {
            posterUrl: matched.posterUrl || rec.posterUrl,
            overview: matched.overview || rec.overview,
            synopsis: matched.synopsis || rec.synopsis || '',
            releaseDate: matched.releaseDate || rec.releaseDate,
            endDate: matched.endDate || rec.endDate,
          },
        });
      } else {
        // Notion以外の追加済み作品もWikipedia APIからあらすじを補完
        try {
          const res = await fetch(
            `/api/search?category=synopsis&q=${encodeURIComponent(rec.title)}`
          );
          if (res.ok) {
            const data = (await res.json()) as { overview?: string; synopsis?: string };
            updates.push({
              id: rec.id,
              patch: {
                overview: rec.overview || data.overview || '',
                synopsis: data.synopsis || '',
              },
            });
          } else {
            updates.push({ id: rec.id, patch: { synopsis: '' } });
          }
        } catch {
          updates.push({ id: rec.id, patch: { synopsis: '' } });
        }
      }
    }

    if (firebaseUser) {
      const count = await syncExistingRecordsBatch(firebaseUser.uid, updates);
      showToast(`既存データ${count}件を最新情報（あらすじ追加・視聴日削除）へ更新しました！`);
      return;
    }

    if (previewMode) {
      const map = new Map(updates.map((u) => [u.id, u.patch]));
      setRecords((prev) =>
        prev.map((item) => {
          const patch = map.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );
      showToast(`既存データ${updates.length}件を更新しました（プレビュー）`);
    }
  };

  // 認証初期化中ローディング
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-zinc-950 text-slate-700 dark:text-zinc-300">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        <p className="text-sm font-semibold">ログイン状態を確認しています...</p>
      </div>
    );
  }

  // 未ログイン時は Google ログイン画面を表示
  if (!firebaseUser && !previewMode) {
    return (
      <LoginScreen
        isFirebaseConfigured={isFirebaseConfigured}
        onGoogleLogin={signInWithGoogle}
        onEnterPreviewMode={() => setPreviewMode(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const activeUser: AuthUserInfo = firebaseUser
    ? {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName,
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL,
      }
    : {
        uid: 'preview',
        displayName: 'Preview Mode',
        email: null,
        photoURL: null,
        isPreview: true,
      };

  const selectedRecord = records.find((r) => r.id === selectedRecordId) ?? null;

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors duration-300">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        totalCount={records.length}
        user={activeUser}
        onSignOut={handleSignOut}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:pb-16">
        {recordsLoading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-zinc-400">
            <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
            <p className="text-sm font-semibold">クラウドから作品データを同期しています...</p>
          </div>
        ) : (
          <div key={activeTab} className="animate-tab-enter">
            {activeTab === 'home' && (
              <HomePage
                records={records}
                onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                onNavigate={handleSelectTab}
                onOpenAddModal={(cat) => {
                  setAddModalCategory(cat ?? 'movie');
                  setAddModalOpen(true);
                }}
                pendingNotionCount={pendingNotionRecords.length}
                onImportNotion={handleImportNotion}
                pendingSyncCount={pendingSyncRecords.length}
                onSyncExisting={handleSyncExisting}
              />
            )}

            {activeTab === 'timeline' && (
              <TimelinePage
                records={records}
                onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
              />
            )}

            {activeTab === 'collection' && (
              <CollectionPage
                records={records}
                onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
              />
            )}
          </div>
        )}
      </main>

      <MediaDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecordId(null)}
        onUpdate={handleUpdateRecord}
        onDelete={handleDeleteRecord}
      />

      <AddMediaModal
        isOpen={addModalOpen}
        initialCategory={addModalCategory}
        onClose={() => setAddModalOpen(false)}
        onAddRecord={handleAddRecord}
      />

      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold shadow-2xl border border-white/10 dark:border-zinc-200 animate-poster-pop">
          <CheckCircle2 className="w-4 h-4 text-amber-400 dark:text-amber-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default App;
