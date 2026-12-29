# Supabase setup

1. In the Supabase SQL Editor, run [`schema.sql`](schema.sql).
2. In Authentication → URL Configuration, set the Site URL to `https://yusa0903.github.io/AI-topic/` and add that URL to the Redirect URLs list. Add the local development URL there too if you use one.
3. In Data API settings, make sure the `public` schema and `report_labels` table are exposed.
4. Keep the email provider enabled. The app sends a passwordless sign-in link by email.
5. The app uses the project's URL and publishable key in `app.js`. The publishable key is intended for browser code. Never put a secret or service-role key in this repository.

After setup, use “ログインして同期” and sign in with the same email address on each device. Existing browser-local labels are imported on the first sign-in for that account. Later changes are saved to the account's `report_labels` rows and reloaded when the app regains focus.
