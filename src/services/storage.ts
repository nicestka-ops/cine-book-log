import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  onSnapshot,
  Unsubscribe,
  UpdateData,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { MediaCategory, MediaRecord, NewMediaInput, ThemeMode } from '../types/media';
import { db } from './firebase';

const THEME_STORAGE_KEY = 'media_archive_theme_v1';

/**
 * Firestore へ保存する前に undefined フィールドを除去・正規化する
 */
function sanitizeForFirestore<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      clean[key] = val;
    }
  }
  return clean;
}

function toMediaRecord(id: string, raw: Record<string, unknown>): MediaRecord {
  return {
    id,
    category: (raw.category as MediaCategory) || 'movie',
    title: String(raw.title ?? ''),
    subtitle: raw.subtitle ? String(raw.subtitle) : undefined,
    posterUrl: String(raw.posterUrl ?? ''),
    releaseDate: String(raw.releaseDate ?? ''),
    endDate: raw.endDate ? String(raw.endDate) : '',
    rating: typeof raw.rating === 'number' ? raw.rating : Number(raw.rating ?? 4.0),
    internalScore:
      typeof raw.internalScore === 'number'
        ? raw.internalScore
        : Number(raw.internalScore ?? 80),
    overview: String(raw.overview ?? ''),
    synopsis: String(raw.synopsis ?? ''),
    externalId: raw.externalId ? String(raw.externalId) : undefined,
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
  };
}

/**
 * ログイン中のGoogleユーザー専用コレクション (`users/{uid}/records`) をリアルタイム購読する
 * スマホ・iPad・PC のいずれかで追加・編集・削除すると全端末へ即座に同期される。
 */
export function subscribeUserRecords(
  uid: string,
  onRecords: (records: MediaRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!db) {
    onRecords([]);
    return () => {};
  }

  const colRef = collection(db, 'users', uid, 'records');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list: MediaRecord[] = snapshot.docs.map((docSnap) =>
        toMediaRecord(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onRecords(list);
    },
    (err) => {
      console.error('Firestore realtime sync error:', err);
      onError?.(err);
    }
  );
}

/**
 * Cloud Firestore に新規作品レコードを追加
 */
export async function createUserRecord(uid: string, input: NewMediaInput): Promise<string> {
  if (!db) {
    throw new Error('Firestore が初期化されていません。');
  }
  const now = new Date().toISOString();
  const colRef = collection(db, 'users', uid, 'records');
  const payload = sanitizeForFirestore({
    ...input,
    overview: input.overview ?? '',
    synopsis: input.synopsis ?? '',
    createdAt: now,
    updatedAt: now,
  });
  const docRef = await addDoc(colRef, payload);
  return docRef.id;
}

/**
 * Cloud Firestore の既存作品レコードを更新
 */
export async function updateUserRecord(
  uid: string,
  recordId: string,
  patch: Partial<NewMediaInput>
): Promise<void> {
  if (!db) {
    throw new Error('Firestore が初期化されていません。');
  }
  const docRef = doc(db, 'users', uid, 'records', recordId);
  const payload = sanitizeForFirestore({
    ...patch,
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(docRef, payload as UpdateData<DocumentData>);
}

/**
 * Cloud Firestore から作品レコードを削除
 */
export async function deleteUserRecord(uid: string, recordId: string): Promise<void> {
  if (!db) {
    throw new Error('Firestore が初期化されていません。');
  }
  const docRef = doc(db, 'users', uid, 'records', recordId);
  await deleteDoc(docRef);
}

/**
 * Cloud Firestore へ複数作品を一括インポート（Notion移行用）
 */
export async function importUserRecordsBatch(
  uid: string,
  inputs: NewMediaInput[]
): Promise<number> {
  if (!db) {
    throw new Error('Firestore が初期化されていません。');
  }
  if (inputs.length === 0) return 0;

  const colRef = collection(db, 'users', uid, 'records');
  const batch = writeBatch(db);
  const baseTime = Date.now();

  inputs.forEach((input, idx) => {
    const newDocRef = doc(colRef);
    const ts = new Date(baseTime - idx * 1000).toISOString();
    const payload = sanitizeForFirestore({
      ...input,
      overview: input.overview ?? '',
      synopsis: input.synopsis ?? '',
      createdAt: ts,
      updatedAt: ts,
    });
    batch.set(newDocRef, payload);
  });

  await batch.commit();
  return inputs.length;
}

/**
 * 既存のFirestoreレコードに「あらすじ（ネタバレあり）」を一括反映し、不要になった視聴日フィールドを削除する
 */
export async function syncExistingRecordsBatch(
  uid: string,
  updates: Array<{ id: string; patch: Partial<NewMediaInput> }>
): Promise<number> {
  if (!db) {
    throw new Error('Firestore が初期化されていません。');
  }
  if (updates.length === 0) return 0;

  const batch = writeBatch(db);
  const now = new Date().toISOString();

  for (const { id, patch } of updates) {
    const docRef = doc(db, 'users', uid, 'records', id);
    const payload = {
      ...sanitizeForFirestore(patch as Record<string, unknown>),
      watchedDate: deleteField(),
      updatedAt: now,
    };
    batch.update(docRef, payload as UpdateData<DocumentData>);
  }

  await batch.commit();
  return updates.length;
}

/**
 * 端末ごとの表示テーマ設定（ダーク／ライトモード）の保存・取得
 */
export function loadThemePreference(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}
