# enough for pickles? — PWA for two people

A mobile-first installable web app. It supports income, expenses, categories, attribution to either partner, shared balance/history, and credit balances.

## Publish the app (GitHub Pages)
1. Open your repository `elliesfreedom/enough-for-pickles`.
2. Click **Add file → Upload files**.
3. Upload the *contents* of this folder: `index.html`, `app.js`, `style.css`, `manifest.json`, `sw.js`, `icon.svg`, `supabase.sql`, and this README. Do not upload only the ZIP.
4. Commit to branch `main`.
5. Open **Settings → Pages**. Select **Deploy from a branch**, `main`, `/(root)`, then Save.
6. Wait for the Pages deployment to finish. The project URL is:
   `https://elliesfreedom.github.io/enough-for-pickles/`
   (A 404 before the first successful deployment is expected.)

## Enable shared sync (required for two iPhones)
1. Create a free Supabase project at https://supabase.com/.
2. In Supabase open **SQL Editor → New query**, paste all of `supabase.sql`, and click Run.
3. In Supabase open **Project Settings → API**. Copy the Project URL and the public `anon`/publishable key.
4. Open the published app. Paste those two values into the setup fields and press Connect.
5. On iPhone 1 create an account with email and password. Confirm the email if Supabase asks.
6. Sign in, then create the household. The app displays an invitation code.
7. On iPhone 2 open the same app URL, paste the same Supabase URL/key, create a second account, sign in, and enter the invitation code.

Never put a Supabase `service_role` secret key in this app. The browser only uses the public anon/publishable key; row-level security protects household data.

## Add to iPhone
Open the app URL in Safari → Share → Add to Home Screen.

## Honest status
The app's frontend and SQL-backed two-member household flow are implemented. The app requires the one-time GitHub Pages and Supabase setup above before it is online and syncing. Free hosting/database plans have usage limits and can change. No bank connection is included.
