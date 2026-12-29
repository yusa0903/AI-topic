# Vercel deployment

This repository is a static HTML/CSS/JavaScript site. `vercel.json` explicitly sets the repository root as the output directory so the Markdown files under each topic folder are included with the app. No build command is needed.

1. Import the `AI-topic` repository in Vercel.
2. Set the Framework Preset to **Other** and the Root Directory to the repository root. Leave the Build Command empty. The included `vercel.json` sets the Output Directory to `.`.
3. Deploy and copy the production URL.
4. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to the production URL and add the same URL to Redirect URLs. The app redirects email sign-in links back to the URL currently open.
5. Open the production URL, sign in, and test label sync on another device.
6. After the Vercel site works, disable GitHub Pages in the repository's Settings → Pages.

The repository remains the source code location. Vercel serves the website; Supabase handles authentication and per-user label storage.
