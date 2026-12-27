# Oakland and East Bay Kids

An interactive map and directory of verified, open-enrollment K–12 after-school activities and OUSD school-year break day camps across Oakland, Piedmont, Berkeley, Alameda, Emeryville, and San Leandro.

## Features
- Split-screen **OpenStreetMap + List** directory (no map API key required)
- **After-School** and **Day Camps** (OUSD school-year break & no-school days) tabs
- Individual grade-year multi-select (`K`–`12`) with sibling match mode
- Grouped **Oakland** toggle (including Oakland neighborhoods and Piedmont) plus neighboring East Bay cities with live faceted counts
- Multi-select sub-filters for **Sports & Swim** and **Language**
- Distance filter (`Within X mi` of an address or ZIP)
- Independent third-party parent review summaries and contact info in each detail drawer

## Run Locally
```bash
npm install
npm run validate
npm run build
ADMIN_PASSCODE=your-secret-passcode npm start
```
Open `http://localhost:3001`.

The private admin review queue is accessible at `http://localhost:3001/admin` (or `Cmd+Shift+A` / `Ctrl+Shift+A`) when `ADMIN_PASSCODE` is set.

## Static Hosting on GitHub Pages
This repository includes `.github/workflows/deploy-pages.yml`, which automatically builds a static catalog (`public/catalog.json` → `dist/catalog.json`) and deploys to GitHub Pages on every push to `main`.

To enable it once:
1. Push this repository to GitHub (`main` branch).
2. Open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.

On the static GitHub Pages site, the **Add Activity / Add Camp** form relays submissions privately via Web3Forms (keeping the organizer's email address hidden). Optionally set `VITE_WEB3FORMS_KEY` at build time to override the access key.

## AI Assistant ("What are you looking for?")
The floating bottom-right assistant searches all catalog listings and can check linked provider websites live via **Gemini 2.5 Flash with Google Search grounding**.

1. Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Create a free **Cloudflare Worker**, paste `worker/chat-worker.js` into it, and add a secret named `GEMINI_API_KEY` (or deploy via `wrangler` using `worker/wrangler.toml`).
3. In your GitHub repo, open **Settings → Secrets and variables → Actions → Variables**, add `VITE_CHAT_API_URL` set to your Worker URL, and re-run **Deploy to GitHub Pages**.

Until `VITE_CHAT_API_URL` is set (or `GEMINI_API_KEY` is passed when running locally), the widget gracefully falls back to instant catalog search with clickable program cards.
