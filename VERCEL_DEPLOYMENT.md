# Vercel deployment

This repository is a static HTML/CSS/JavaScript site. Vercel serves the project root directly; no build command is needed.

1. Import the `AI-topic` repository in Vercel.
2. Set the Framework Preset to **Other**, the Root Directory to the repository root, and leave the Build Command empty. Use `.` as the Output Directory if Vercel asks for one.
3. Deploy and copy the production URL.
4. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to the production URL and add the same URL to Redirect URLs. The app redirects email sign-in links back to the URL currently open.
5. Open the production URL, sign in, and test label sync on another device.
6. After the Vercel site works, disable GitHub Pages in the repository's Settings → Pages.

The repository remains the source code location. Vercel serves the website; Supabase handles authentication and per-user label storage.
