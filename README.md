# AI-topic

## このリポジトリについて

AIが産業や仕事に与える影響を、ニュースの整理とモデル性能の比較を通じて記録しています。

- **コンサル業界動向:** 国内外のコンサルティング会社のAI関連ニュース、業界の変化、規制・政策や企業への示唆を日付ごとにまとめています。
- **AIモデル比較一覧:** テキスト、画像、動画、音声などのAIモデルを、公開情報やベンチマークに基づいて性能・速度・価格の観点から比較しています。

## Webアプリ

**Webアプリ:** [https://ai-topic.vercel.app](https://ai-topic.vercel.app)

フロントエンドはVercelで配信し、ログインはSupabaseで行います。画面・データ構造は[設計書](docs/DESIGN.md)、配信手順は[Vercelガイド](docs/VERCEL_DEPLOYMENT.md)を参照してください。

## 情報の更新方法

1. レポートを追加するときは、内容に合うテーマのフォルダー（`src/consulting-trends/`、`src/AIモデル比較一覧/`、`src/X Trends Digest/`）に、`YYYY-MM-DD.md` 形式のファイル名でMarkdownを追加します。既存レポートの訂正は該当するMarkdownファイルを編集します。
2. リポジトリのルートで `python3 scripts/update_readme.py` を実行します。READMEのテーマ別一覧と、アプリが使う `data/report-index.json` が更新されます。README内の `theme-index` マーカーで囲まれた範囲は自動生成されるため、直接編集しないでください。
3. レポートと生成されたREADME・JSONの変更を確認し、まとめてコミットしてGitHubへpushします。GitHub上のREADME一覧はこの更新で反映されます。push後はVercelがデプロイし、アプリ用一覧もビルド時に生成します（VercelからGitHubへの自動コミットは行われません）。
4. READMEの概要、WebアプリURL、説明文などを変更するときは、該当箇所をREADMEで直接編集します。新しいテーマを追加する場合は、テーマのフォルダーに加えて `scripts/update_readme.py` の `THEME_TITLES` に表示名を登録してください。

## テーマ別ファイル・更新履歴

各レポートは作成日ごとのファイルとして管理しています。以下はGitHub上の一覧スナップショットです。Webアプリの一覧はVercelのデプロイ時に生成されます。

<!-- theme-index:start -->
### コンサル業界動向

| 日付 | ファイル |
|---|---|
| 2026-12-28 | [src/consulting-trends/2026-12-28.md](src/consulting-trends/2026-12-28.md) |
| 2026-12-22 | [src/consulting-trends/2026-12-22.md](src/consulting-trends/2026-12-22.md) |
| 2026-12-21 | [src/consulting-trends/2026-12-21.md](src/consulting-trends/2026-12-21.md) |

その他のファイル: [src/consulting-trends/](src/consulting-trends/)

### AIモデル比較一覧

| 日付 | ファイル |
|---|---|
| 2026-12-28 | [src/AIモデル比較一覧/2026-12-28.md](src/AIモデル比較一覧/2026-12-28.md) |
| 2026-12-21 | [src/AIモデル比較一覧/2026-12-21.md](src/AIモデル比較一覧/2026-12-21.md) |

その他のファイル: [src/AIモデル比較一覧/](src/AIモデル比較一覧/)

### X Trends Digest

| 日付 | ファイル |
|---|---|
| 2026-12-30 | [src/X Trends Digest/2026-12-30.md](src/X Trends Digest/2026-12-30.md) |

その他のファイル: [src/X Trends Digest/](src/X Trends Digest/)
<!-- theme-index:end -->