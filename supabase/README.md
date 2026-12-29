# Supabase backend setup

Vercel serves the static frontend. Supabase provides email-link authentication and per-user report labels.

1. In the Supabase SQL Editor, run [`schema.sql`](schema.sql).
2. In Data API settings, make sure the `public` schema and `report_labels` table are exposed.
3. Keep the email provider enabled. The app sends a passwordless sign-in link by email.
4. After the first Vercel deployment, copy its production URL. Set it as the Site URL in Authentication → URL Configuration and add it to the Redirect URLs list. Add any Vercel preview URL patterns only if you intend to sign in on preview deployments.

The project URL and publishable key are in `app.js`; the publishable key is intended for browser code. Never put a Supabase secret or service-role key in this repository.

Sign in with the same email address on each device. Existing browser-local labels are imported on the first sign-in for that account. Later changes are saved to the account's `report_labels` rows and reloaded when the app regains focus.
