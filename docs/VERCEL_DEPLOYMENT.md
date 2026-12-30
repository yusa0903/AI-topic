# Vercel deployment

This repository is a static HTML/CSS/JavaScript site. Report Markdown files live in theme folders under `src/`. During each deployment, the Build Command in `vercel.json` runs `python3 scripts/update_readme.py` to generate `data/report-index.json` and the README index from those files. The README index shows up to the three newest files per topic and links to the topic folder for the rest; the app's JSON catalog contains all dated files. The generated files are included in the repository-root output directory (`.`); the build does not commit them back to GitHub.

1. Import the `AI-topic` repository in Vercel.
2. Set the Framework Preset to **Other** and the Root Directory to the repository root. Keep the Output Directory as `.`. The included `vercel.json` configures the build command; do not override it with an empty command in the project settings.
3. Deploy and copy the production URL.
4. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to the production URL and add the same URL to Redirect URLs. The app redirects email sign-in links back to the URL currently open.
5. Open the production URL, sign in, and test label sync on another device.
6. After the Vercel site works, disable GitHub Pages in the repository's Settings → Pages.

The repository remains the source code location. Vercel serves the website and generates its report catalog during deployment; Supabase handles authentication and per-user label storage. GitHub's README report index is not automatically committed or updated by Vercel builds.
