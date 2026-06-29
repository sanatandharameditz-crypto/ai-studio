# Karkhana — AI Studio Prototype

A working prototype of the **AI Studio for Business Management** concept — an
interactive dashboard demonstrating Inventory, Production, Worker Management,
and Profit & Loss for a small Indian factory (demo business: *Anand Namkeen
Udyog*), with a live AI assistant and natural-language "Quick Log" powered by
Claude.

## What's real vs. simulated

- **Real:** the AI Supervisor chat and Quick Log bar make genuine calls to
  Claude (via the `/api/claude` serverless function). Production → Inventory
  automation, P&L calculation, and the Activity Trail are all live logic
  running on real state, not canned screenshots.
- **Simulated for the demo:** Google Sheets and n8n aren't actually wired up —
  React state stands in for them. Barcode "scanning" is a one-click stand-in
  rather than a camera.
- **Data persistence:** none yet — everything resets on page reload. This is
  a prototype, not the production data layer described in the PRD.

## Tech stack

- [Vite](https://vitejs.dev/) + React
- [Tailwind CSS](https://tailwindcss.com/) for layout utilities
- [lucide-react](https://lucide.dev/) for icons
- [Recharts](https://recharts.org/) for the P&L trend chart
- A single Vercel serverless function (`/api/claude.js`) that proxies chat
  requests to the Anthropic API, so the API key never reaches the browser

## Run it locally

```bash
npm install
npm run dev
```

This starts the Vite dev server (usually at `http://localhost:5173`). The AI
features won't respond yet at this point — see the next section.

### Enabling the AI features locally

The app calls `/api/claude`, a serverless function that needs an Anthropic
API key on the server side. To run that locally too, use the
[Vercel CLI](https://vercel.com/docs/cli):

```bash
npm install -g vercel
cp .env.example .env.local   # then paste your real key into .env.local
vercel dev
```

Get an API key from [console.anthropic.com](https://console.anthropic.com/) →
**API Keys**. Keep it out of git — `.env.local` is already in `.gitignore`.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
   Vercel auto-detects the Vite framework — no build settings to change.
3. Before the first deploy (or right after), go to
   **Project → Settings → Environment Variables** and add:
   - `ANTHROPIC_API_KEY` = your key from console.anthropic.com
4. Deploy. Vercel builds the Vite frontend as a static site and deploys
   `api/claude.js` as a serverless function automatically — no extra config
   needed.

Once live, the AI Supervisor chat and Quick Log will work exactly as they did
in the original prototype, just running on your own Vercel URL instead of
inside Claude.ai's artifact sandbox.

## Project structure

```
.
├── api/
│   └── claude.js        # Serverless proxy to the Anthropic API
├── src/
│   ├── App.jsx           # The whole dashboard (single component)
│   ├── main.jsx           # React entry point
│   └── index.css          # Tailwind directives
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
└── postcss.config.js
```

## Where this fits in the bigger picture

This prototype demonstrates the core loop from the product concept: native
automation (Production auto-deducts Inventory) and an AI reasoning layer
(Quick Log + chat) sitting on top of a data layer — without the app-stacking
that competitors like Shopify require, or the cost opacity common to ERPs
like Odoo. See the companion PRD and Complete Summary documents for the full
feature set, subscription tiers, and roadmap this prototype is built from.
