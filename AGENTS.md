# Codex作業ガイド

## プロジェクト概要

Insight Libraryは、テーマ別のMarkdownレポートを検索・閲覧する静的Webアプリです。フロントエンドはVercel、メールリンク認証とユーザー別ラベル同期はSupabaseを使います。詳しい仕様は[`DESIGN.md`](DESIGN.md)を参照してください。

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

- コード変更時は`DESIGN.md`と`README.md`の記載を実装と照合し、必要に応じて同じ作業で文書も更新してください。READMEの自動生成範囲は直接編集せず、生成スクリプトで同期してください。
- コード変更が完了したら、変更をコミットしてGitHubのリモートリポジトリへpushしてください。pushの成否を確認し、失敗した場合は理由と未反映の状態を報告してください。
