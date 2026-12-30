# Insight Library 設計書

## 1. 目的

テーマ別に蓄積したMarkdownレポートを、ブラウザー上で検索・閲覧・整理できる静的Webアプリとして提供する。レポート本文はGitリポジトリで管理し、読了・後で読む状態は端末間で共有できる。

## 2. システム構成

```text
GitHub repository
  ├─ index.html / styles.css / app.js
  ├─ README.md (GitHub向けテーマ別一覧)
  ├─ data/report-index.json (アプリ向けテーマ別一覧)
  └─ src/<topic>/*.md (レポート本文)
          │ Vercelビルド時に一覧を生成してデプロイ
          ▼
Vercel (静的ファイル配信)
  ├─ index.html / styles.css / app.js
  ├─ data/report-index.json
  └─ テーマ別レポートMarkdown
          │ ブラウザーが取得・表示
          ▼
ブラウザー (検索、閲覧、ラベル操作)
  └─ Supabase JavaScript client
          ├─ Supabase Auth (メールリンク認証)
          └─ Postgres.report_labels (ラベル同期)
```

| 領域 | 役割 | 主な管理先 |
|---|---|---|
| フロントエンド | 一覧、検索、本文表示、ラベル操作 | `index.html`, `styles.css`, `app.js` |
| レポート本文 | Markdownファイルの保管 | `src/consulting-trends/`, `src/AIモデル比較一覧/`, `src/X Trends Digest/` |
| 一覧データ | 表示対象ファイルとカテゴリの定義 | `data/report-index.json` |
| 一覧生成 | テーマディレクトリからJSON一覧とREADMEの表を生成 | `scripts/update_readme.py` |
| 静的ホスト | Gitの内容を配信 | Vercel、`vercel.json` |
| 認証・同期 | メールリンク認証、ユーザー別ラベル | Supabase Auth、`public.report_labels` |

## 3. 画面と機能

### 3.1 ライブラリ画面

- 左側にライブラリ全体とテーマを表示する。帯は折りたたみ可能。
- テーマを選択すると、中央のレポート一覧をそのテーマに絞る。左メニューのテーマ名では配下のファイル一覧を開閉し、初期状態では各テーマを折りたたむ。
- TOPICS横の更新ボタンは、デプロイ済みの `data/report-index.json` とレポート本文を再取得する。テーマとファイル一覧は取得したデータから生成するため、新しいテーマやファイルも反映される。
- テーマ配下には日付付きファイル名、未読・読了状態、後で読む操作を表示する。
- レポート一覧の各カードとレポート表示ダイアログからも、後で読む状態を追加・解除できる。
- 上部にはレポート総数、テーマ数、最新レポート日付を表示する。
- 最新レポートを強調表示し、全件一覧からも開ける。

### 3.2 検索と絞り込み

- キーワードはレポート名、テーマ名、本文を対象に部分一致検索する。
- 検索時は該当レポートだけを一覧に表示し、カード内のタイトル・抜粋に該当語をハイライトする。
- テーマ、ラベル（すべて／未読／読了／後で読む）、日付順を組み合わせて絞り込む。
- 条件に合うレポートがない場合は空状態とフィルター解除操作を表示する。

### 3.3 レポート表示

- レポートカードを選択すると、本文をダイアログに表示する。
- 本文は見出し、段落、箇条書き、番号付きリスト、引用、区切り線、表、簡易インライン書式を描画する。
- ファイルを開いた時点で読了として扱う。未読は読了記録がない状態。
- 後で読むは明示操作で追加・解除する。読了とは独立した状態。
- 後で読むの状態は、サイドメニュー・レポート一覧・表示ダイアログ間で即時に同期する。

### 3.4 認証

- 「ログインして同期」からメールアドレスを送信し、Supabaseのマジックリンクでログインする。
- ログインしなくても、公開設定されたVercelサイトではレポートの閲覧ができる設計。
- 認証はラベルのクラウド同期に使い、本文の取得には使わない。

## 4. レポートの登録と読み込み

1. `src/` 配下のテーマフォルダー（`consulting-trends/`、`AIモデル比較一覧/`、`X Trends Digest/`）にMarkdownを追加する。サブフォルダも検索対象。アプリ一覧に載せるにはファイル名に `YYYY-MM-DD` 形式の日付が必要。
2. VercelはGit連携によるデプロイ時に、`vercel.json` のBuild Commandから `scripts/update_readme.py` を実行する。
3. スクリプトはREADME内の各テーマについて日付の新しいファイルを最大3件表示し、残りを確認できるテーマフォルダーへのリンクを付ける。同時に、アプリ用 `data/report-index.json` には日付付きファイルを全件出力する。生成物はデプロイ成果物に含まれるが、GitHubリポジトリへ自動コミットされない。そのためGitHub上のREADME一覧は最新のコミット時点のスナップショットとなる。
4. フロントエンドは `data/report-index.json` を読み、各レポート本文をドメインルート基準のURLで取得する。日本語テーマ名などを含む各パス要素はURLエンコードする。READMEはGitHub上の案内用で、アプリ起動時には取得しない。
5. 全本文の取得後、日付順で一覧・左メニューを描画する。TOPICS横の更新ボタンでも同じ一覧と本文を再取得し、ブラウザーキャッシュを使わずに最新状態を読み込む。

現在の主なパス例:

| リポジトリ内 | Vercel上のURLパス |
|---|---|
| `src/consulting-trends/2026-12-28.md` | `/src/consulting-trends/2026-12-28.md` |
| `src/AIモデル比較一覧/2026-12-28.md` | `/src/AI%E3%83%A2%E3%83%87%E3%83%AB%E6%AF%94%E8%BC%83%E4%B8%80%E8%A6%A7/2026-12-28.md` |
| `src/X Trends Digest/2026-12-30.md` | `/src/X%20Trends%20Digest/2026-12-30.md` |

VercelのFramework PresetはOther、Root Directoryはリポジトリ直下。`vercel.json` のBuild Commandは `python3 scripts/update_readme.py`、`outputDirectory` は `.` で、生成後のリポジトリ直下を配信する。Production URLは `https://ai-topic.vercel.app/`。

## 5. ラベル保存と同期

### 5.1 データモデル

テーブル `public.report_labels` は、ユーザーとレポートパスの組を主キーとする。

| カラム | 型 | 用途 |
|---|---|---|
| `user_id` | `uuid` | Supabase AuthのユーザーID。ユーザー削除時に行も削除 |
| `report_path` | `text` | リポジトリ相対のレポートパス |
| `is_read` | `boolean` | 読了状態 |
| `read_later` | `boolean` | 後で読む状態 |
| `updated_at` | `timestamptz` | 更新日時 |

`(user_id, report_path)` が主キー。Row Level Securityを有効にし、認証済みユーザーが自分の `user_id` の行だけ読み書きできるポリシーを設定する。匿名ロールにはテーブル権限を付与しない。

### 5.2 同期手順

- 未ログイン時は `localStorage` の `insight-library-reading-state` に読了・後で読むパスを保存する。
- 初回ログイン時、同じブラウザーに保存されたローカル状態をアカウントの状態に統合し、Supabaseへupsertする。
- 以降はアカウントのSupabase行を読み込み、ラベル変更時に対象行をupsertする。
- 同じメールアカウントで別端末にログインすると、そのアカウントの行を読み込む。
- ウィンドウのフォーカス復帰、タブの表示復帰時にクラウド状態を再取得する。
- サインアウト後は画面上の認証ユーザーとラベル状態をクリアする。

レポート識別子にはファイルの相対パスを使用する。ファイル名変更時はREADMEの一覧と、既存ラベルとの互換性を確認する。旧AIモデル比較ファイル名に対するパス正規化処理は `app.js` にある。

## 6. セキュリティと公開設定

- Supabaseのブラウザー向けPublishable Keyのみをフロントエンドで使用する。Secret / service-role keyは配置しない。
- ラベルテーブルの保護はSupabase RLSが担う。
- メール認証のSite URLとRedirect URLsには、利用するVercelの安定したProduction URLを登録する。
- VercelのDeployment Protectionはファイルアクセスにも適用される。サイトとMarkdownをログインなしで公開する場合、Production URLを公開設定にするか、公開対象ドメインに対する保護例外を設定する。
- Supabase標準メール配信には送信上限がある。継続利用時は独自SMTPを設定する。

## 7. 運用・変更時の注意

- 新しいテーマを追加するときは、`src/` 配下にテーマディレクトリを追加し、`scripts/update_readme.py` の `THEME_TITLES` を更新する。
- Markdownの一覧が更新されない場合は、Vercelのビルドログと `data/report-index.json` を確認する。GitHub上のREADME一覧はVercelビルドだけでは更新されない。
- レポートが読み込めない場合は、Vercelの対象デプロイにファイルと `data/report-index.json` が含まれること、Root Directory / Output Directory、Deployment Protectionを確認する。画面のエラーメッセージには失敗したパスとHTTPステータスが表示される。
- GitHubの連携ブランチへのpushでVercelがデプロイし、ビルド時に一覧を生成する。一覧生成のためのGitHub Actionsによるコミットやpushは行わない。

## 8. 主な実装ファイル

| ファイル | 責務 |
|---|---|
| `index.html` | 画面構造、入力欄、ダイアログ |
| `styles.css` | レイアウト、テーマ、レスポンシブ表示 |
| `app.js` | JSON一覧解析、Markdown取得・描画、検索、ラベル、認証・同期 |
| `README.md` | GitHub向けレポート一覧。各テーマの最新3件とテーマフォルダーへのリンクを自動生成 |
| `data/report-index.json` | Vercelビルド時に生成され、アプリが読むテーマ・日付・相対パス |
| `scripts/update_readme.py` | テーマフォルダからREADME索引とアプリ用JSONを生成 |
| `supabase/schema.sql` | ラベルテーブル、権限、RLSポリシー |
| `vercel.json` | ビルド時の一覧生成コマンドと静的配信の出力ディレクトリ |
