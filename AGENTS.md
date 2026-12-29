# Codex作業ガイド

## プロジェクト概要

Insight Libraryは、テーマ別のMarkdownレポートを検索・閲覧する静的Webアプリです。フロントエンドはVercel、メールリンク認証とユーザー別ラベル同期はSupabaseを使います。詳しい仕様は[`docs/DESIGN.md`](docs/DESIGN.md)を参照してください。

## 主なファイル

- `index.html`: 画面の構造とダイアログ
- `styles.css`: レイアウト、表示状態、レスポンシブ対応
- `app.js`: 一覧取得、検索、Markdown表示、ラベル、Supabase Authと同期
- `data/report-index.json`: アプリが使う生成済みレポート一覧
- `scripts/update_readme.py`: MarkdownファイルからREADMEとJSON一覧を生成
- `.github/workflows/update-readme.yml`: `main`へのpush時と毎日0:17（Asia/Tokyo）に一覧生成を実行
- `supabase/schema.sql`: `report_labels`テーブルとRLSポリシー
- `vercel.json`: リポジトリ直下を静的出力先に指定

## 変更時のルール

- コード変更時は`docs/DESIGN.md`と`README.md`の記載を実装と照合し、必要に応じて同じ作業で文書も更新してください。READMEの自動生成範囲は直接編集せず、生成スクリプトで同期してください。
- コード変更が完了したら、変更をコミットしてGitHubのリモートリポジトリへpushしてください。pushの成否を確認し、失敗した場合は理由と未反映の状態を報告してください。
- フロントエンドはVanilla JavaScript/CSS/HTMLで、ビルド工程を持ちません。必要性がなければフレームワークや依存パッケージを追加しないでください。
- レポート本文は`consulting-trends/`または`AIモデル比較一覧/`に置きます。一覧登録にはファイル名に`YYYY-MM-DD`形式の日付が必要です。スクリプトは各テーマ内を再帰的に検索します。
- READMEの`theme-index`範囲と`data/report-index.json`は生成物です。手作業で片方だけ変更せず、`python scripts/update_readme.py`で同期してください。
- アプリはREADMEを一覧データとして取得しません。`data/report-index.json`から一覧を読み、レポート本文を取得します。
- 静的ファイルのURLはドメインルート基準で組み立てます。日本語を含むパスは各パス要素を個別にURLエンコードしてください。
- ラベルの識別子はリポジトリ相対のレポートパスです。レポートのパスを変更すると既存のローカル状態やSupabaseラベルに影響するため、必要なら移行方法も更新してください。
- Markdown描画やHTML生成を変更するときは、外部コンテンツをそのままHTMLとして挿入しないでください。既存のエスケープ処理を維持してください。
- ブラウザーに置くSupabaseキーはPublishable Keyに限ります。Secret keyやservice-role key、認証情報をソースやログに含めないでください。ラベルアクセスはRLSでユーザー自身の行に制限します。
- Supabaseのメール認証URLはProduction URL `https://ai-topic.vercel.app/`を基準にしてください。VercelのDeployment Protectionを変える場合は、サイトとMarkdownの公開範囲への影響を確認してください。

## レポート追加の流れ

1. 日付を含むMarkdownファイルをテーマフォルダへ追加します。
2. `main`にpushするとGitHub ActionsがREADMEとJSON一覧を更新します。変更がなければ生成コミットは作られません。
3. Vercelは連携ブランチへのpushをデプロイします。Actionsが生成物をコミットした場合も、そのコミットがデプロイ対象になります。
4. 公開後はProduction URLで一覧JSONとレポート本文の配信状態を確認します。

## 検証

- リポジトリに専用のテストコマンドやパッケージ管理ファイルはありません。存在しないテストコマンドを追加・実行しないでください。
- 一覧生成を変更した場合は、生成スクリプトを実行してREADMEとJSONの両方を確認します。
- コード変更時は、変更範囲と実行可能な確認方法を報告し、行っていない検証を行ったように記載しないでください。
