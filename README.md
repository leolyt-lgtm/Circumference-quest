# Circumference Quest: Pi-Monsters Battle (Netlify Blobs Edition)

Primary 6 Mathematics RPG battle game aligned with **Modern Primary Mathematics (2nd Ed.) 6B Module 7, Unit 13: Applications of Circumference**.

## Folder Structure
- `public/index.html` — Complete interactive web game (200 verified questions, SVG diagrams, battle arena, Teacher Admin PIN `6666`)
- `netlify/functions/records.mjs` — Serverless backend storing up to 50 student records in **Netlify Blobs** (`consistency: "strong"`)
- `netlify.toml` — Netlify build & functions config
- `package.json` — Declares `@netlify/blobs` dependency

## Deploy on Netlify via GitHub
1. Unzip this folder and upload all files (preserving `public/` and `netlify/functions/`) to a GitHub repository.
2. In Netlify, choose **Add new project → Import an existing project → GitHub** and select your repository.
3. Click **Deploy** (Netlify reads `netlify.toml` automatically and installs `@netlify/blobs`).
4. Share the generated `.netlify.app` link with your students! All 50 students share live cloud records across devices automatically.
