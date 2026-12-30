# Classroom Multi-Game Folder (Shared Netlify Blobs Backend)

Host unlimited standalone HTML educational games in one GitHub repository and one public Netlify site, with each game getting its own separate 50-student Netlify Blobs cloud leaderboard.

## Folder Structure
- `public/index.html` — Classroom Game Arcade home portal (lists all games from `public/games.json` with live player counts and 1-click Copy Link buttons)
- `public/games.json` — Optional directory of games shown on the home portal
- `public/circumference.html` — Complete Primary 6 Unit 13 Circumference Quest game (200 verified questions, Teacher Admin PIN `6666`)
- `public/_game-template.html` — Starter HTML template pre-wired to the shared Netlify Blobs backend
- `netlify/functions/records.mjs` — Shared backend (`/.netlify/functions/records?game=<game_id>`) giving every game its own isolated Netlify Blobs store (`consistency: "strong"`)
- `netlify.toml` & `package.json` — Netlify build & `@netlify/blobs` dependency config

## How to Add Any Future Game (30 Seconds)
1. Create any standalone `.html` game (Math, Computer/Scratch, P3–P6, any style) and point its save/load URL to:
   `/.netlify/functions/records?game=YOUR_GAME_ID`
2. Open your GitHub repository → `public/` → **Add file → Upload files**, drop in your new `.html` file (e.g., `speed.html`), and click **Commit changes**.
3. Wait ~30–60 seconds for Netlify to auto-publish. Your new game is live at:
   `https://your-site.netlify.app/speed.html`
4. *(Optional)* Add an entry to `public/games.json` so it also appears on the home portal (`https://your-site.netlify.app/`).
