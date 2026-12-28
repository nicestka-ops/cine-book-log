# CINE & BOOK LOG — 映画・ドラマ・アニメ・小説 クラウド記録管理Webアプリ

これまで視聴・読了した「映画」「ドラマ」「アニメ」「小説・書籍等」の作品を、インターネット上の**実物ポスター・表紙画像**および**作品全体の概要（あらすじ）**とともに記録・管理するWebアプリケーションです。

**Firebase Authentication（Googleログイン）＋ Cloud Firestore** に対応しており、**スマートフォン（iPhone/Android）・iPad・PC** のどの端末からアクセスしてもリアルタイムで同じ記録が同期されます。

---

## 主な機能

1. **Googleログイン ＆ マルチデバイス・リアルタイム同期**
   - Firebase Authentication によるワンタップ Googleログイン。
   - ログインアカウントごと（`users/{uid}/records`）に Cloud Firestore でリアルタイム同期。
2. **インターネットからの実物ポスター・表紙画像 ＆ 作品概要（あらすじ）自動取得**
   - **映画・ドラマ・アニメ**：TMDB API（`language=ja-JP`）から高画質ポスター画像・日本語概要・公開日／地上波放映期間（開始日〜終了日）を自動取得。
   - **小説・書籍等**：Google Books API から表紙画像・書籍概要・出版日を自動取得。
3. **4つの画面構成 ＆ ダーク／ライトモード対応**
   - **ホーム画面**：最近記録した作品の大型ポスター・ヒーロー表示 ＋ 4カテゴリー別マイベストTOP3ランキング（☆0.5刻み評価＋100点内部スコア自動集計）。
   - **公開日（年表・タイムライン）画面**：公開日・放映開始日・出版日の年代別タイムライン。
   - **これまで見た作品一覧画面**：実物ポスター／表紙グリッド表示、検索・並び替え、大型ポスター＆作品概要モーダル（編集・削除対応）。
   - **新規作品追加画面**：カテゴリー選択 → タイトル検索＆候補選択 → 正面に大型ポスター自動表示＆概要・日付自動反映 → ☆0.5刻み星評価＋100点内部スコア記録。

---

## ローカル開発環境のセットアップ

### 1. パッケージのインストール
```bash
npm install
```

### 2. 環境変数（`.env`）の作成
`.env.example` をコピーして `.env` を作成し、Firebase と TMDB のキーを設定します。

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=あなたのFirebase_apiKey
VITE_FIREBASE_AUTH_DOMAIN=あなたのプロジェクトID.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=あなたのプロジェクトID
VITE_FIREBASE_STORAGE_BUCKET=あなたのプロジェクトID.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=あなたのSenderID
VITE_FIREBASE_APP_ID=あなたのAppID

VITE_TMDB_API_KEY=あなたのTMDB_APIキーまたは読取アクセストークン
VITE_GOOGLE_BOOKS_API_KEY=（任意）あなたのGoogleBooks_APIキー
```

### 3. 開発サーバーの起動
```bash
npm run dev
```

---

## 本番公開手順（Firebase ＋ GitHub ＋ Vercel）

### Step 1. Firebase Console の設定
1. [Firebase Console](https://console.firebase.google.com/) で新規プロジェクトを作成します。
2. **ウェブアプリの登録**：
   - プロジェクトトップの「`</>`（ウェブ）」アイコンからアプリを登録し、表示される `firebaseConfig` の値を控えます。
3. **Googleログインの有効化**：
   - 左メニュー **「構築」→「Authentication」→「始める」→「ログイン方法」** を開き、**「Google」** を有効化してプロジェクトのサポートメールを選択し保存します。
4. **Cloud Firestore の作成とセキュリティルール設定**：
   - 左メニュー **「構築」→「Firestore Database」→「データベースの作成」** をクリックし、ロケーション（例：`asia-northeast1` 東京）を選んで作成します。
   - **「ルール」** タブを開き、本リポジトリの [`firestore.rules`](./firestore.rules) の内容を貼り付けて **「公開」** を押します（ログインした本人のみが自分のデータを読み書きできる安全なルールです）。

### Step 2. GitHub リポジトリの作成とプッシュ
1. [GitHub](https://github.com/new) で空の新規リポジトリ（例：`media-archive-app`）を作成します（README等は追加せず空のまま作成）。
2. プロジェクトフォルダで以下のコマンドを実行してプッシュします（`.env` は `.gitignore` により自動的に除外されます）：

```bash
git init
git add .
git commit -m "Initial commit: Firebase Auth, Firestore sync & TMDB/Google Books integration"
git branch -M main
git remote add origin https://github.com/<あなたのGitHubユーザー名>/media-archive-app.git
git push -u origin main
```

### Step 3. Vercel でのデプロイ（公開URLの発行）
1. [Vercel](https://vercel.com/) にGitHubアカウントでログインし、**「Add New...」→「Project」** から先ほどプッシュしたリポジトリを **Import** します。
2. Framework Preset が **Vite** になっていることを確認し、**「Environment Variables」** に以下の環境変数を追加します：
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_TMDB_API_KEY`
   - `VITE_GOOGLE_BOOKS_API_KEY`（任意）
3. **「Deploy」** をクリックすると、数十秒で `https://xxxx.vercel.app` のような公開URLが発行されます。

### Step 4. Firebase「承認済みドメイン」への公開URL登録（重要）
本番URLからGoogleログインを行えるようにするため、発行されたVercelのドメインをFirebaseに登録します。
1. [Firebase Console](https://console.firebase.google.com/) → **「Authentication」→「設定」タブ →「承認済みドメイン」** を開きます。
2. **「ドメインを追加」** をクリックし、Vercelで発行されたドメイン（例：`xxxx.vercel.app` ※`https://` は不要）を入力して追加します。
3. これでスマートフォン（iPhone/Android）・iPad・PC のブラウザから公開URLを開き、Googleログインしてリアルタイム同期を利用できます！（iPhone/iPadのSafariで「ホーム画面に追加」を行うとアプリのようにフルスクリーンで利用可能です）
