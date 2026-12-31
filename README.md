# Dinosaur King: Final Bout
A free, unofficial, non-commercial fan game. It is not affiliated with or endorsed by Sega or any other owner of Dinosaur King.

## Host your own copy
1. Fork this repository on GitHub.
2. At neon.com, create a project, tap **Connect** and copy the connection string.
3. At dashboard.render.com, choose **New > Blueprint** and pick your fork.
4. Paste the connection string as `DATABASE_URL` and deploy. Tables are created automatically.
5. Open your `.onrender.com` link. Install it with **Add to Home Screen** (iPhone) or **Install app** (Android, desktop).

Each copy has one save and no passwords: anyone with your link can play on it and overwrite it. Free Render services sleep when idle, so the first visit can be slow.

## Controls
Touch or mouse; arrows, Enter and Esc; or a gamepad (D-pad or stick, A to select, B to go back).

## Add content
Add one JSON file to `data/chapters/` (e.g. `ch2.json`, same shape as `ch1.json`), `data/dinosaurs/`, `data/cards/` or `data/battlefields/`. Art goes in `public/assets/`; see `ART_NEEDED.md`.

## Run locally
Node 22: `npm ci`, `npm run build`, `npm start`. Saving needs `DATABASE_URL`.

## License
The code is MIT licensed. See `LICENSE` for what that does not cover.
