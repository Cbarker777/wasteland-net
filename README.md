# Wasteland Net

A gamified study tool for the FCC **Technician** (Element 2), **General** (Element 3), and **Amateur Extra** (Element 4) license exams. The grid is down, and your radio knowledge is what keeps your survivor fed, powered, and connected.

- **Official question pools.** Pick one on the Base screen and study, skills, and boss battles all use it:
  - **Technician:** all 409 questions from the NCVEC 2026–2030 pool, including the Feb 19, 2026 errata.
  - **General:** all 423 active questions from the NCVEC 2023–2027 pool, current through the 6th errata (Feb 4, 2026). For exams through June 30, 2027.
  - **General 2027:** all 415 questions from the NCVEC 2027–2031 pool, released Dec 23, 2026. For exams from July 1, 2027. Progress is separate from the current General pool.
  - **Extra:** all 599 active questions from the NCVEC 2024–2028 pool, current through the 4th errata (Feb 4, 2026).

  All four include their pools' diagrams. XP, rank, Supplies, and streaks are shared across pools.
- **Spaced repetition.** Missed questions come back within 3–5 questions. Three correct in a row moves a question to the medium-term pool. Continued success moves it to a long-term pool that still resurfaces now and then.
- **Survivor rank.** XP from correct answers moves you through Scavenger → Signal Runner → Relay Keeper → Net Control → Wasteland Elmer.
- **Ten skill trees per pool.** Each sub-element (T1–T0, G1–G0, or E1–E0) levels up on its own. The Skills screen shows your strengths and weak spots.
- **Exam readiness.** The Skills screen predicts your score if you took the selected exam today, with a likely range, and lists your weakest question groups. It's an estimate from your answers so far: unseen questions start as guesses and follow how often you get new ones right, and overdue reviews fade.
- **Supplies.** They decay a little every day. Correct answers restock them, and fixing a question you missed pays a bonus. Wrong answers never cost Supplies. Running out puts the radio in a low-power state until you study again. It is never game over.
- **Outpost.** Correct answers also bring back Scrap, a building material that never decays. Only wasteland events can take any away. Spend it to build and upgrade six structures (Radio Tower, Water Purifier, Greenhouse, Field Clinic, Solar Array, Signal Bunker). Each one changes the outpost scene and adds a small Supplies or Scrap perk. None of them make questions easier.
- **Daily transmission.** One small challenge a day, such as five antenna questions in a row, for bonus Scrap.
- **Wasteland events.** Now and then trouble breaks out while you study: a dust storm, a solar flare, raider jammers, ten in all, one per topic. Five questions follow. Right answers win extra Scrap and wrong ones cost it. This is the only place in the game a wrong answer costs anything. It only takes Scrap you're holding, and letting an event pass is free.
- **Morse lessons.** Learn Morse by ear with the Koch method: start with two letters at full speed and add one more each time you copy 9 of 10. Each lesson plays the new sound, lets you compare it with the ones you know, then quizzes you. Misses play the right sound and the one you picked, and come up more often. Whole words and call signs open later, and a sound chart is always there. It isn't on the exam, but it pays a little Scrap.
- **Sending Morse.** Plug in a straight key or paddle through a USB adapter that acts as a keyboard (left Ctrl = dit, right Ctrl = dah, with a swap option). It supports straight key and iambic A and B at 5 to 35 WPM, plays a sidetone, shows what you send as text, and scores rounds of letters, words, and call signs.
- **Call sign.** Pick a call sign for your survivor, or use your real one once you're licensed. It's kept in your save and never sent anywhere.
- **Boss battle.** A simulated exam that draws one question from each group, matching the real sub-element distribution. Technician and both General pools are 35 questions (26 to pass), Extra is 50 (37 to pass).
- **Mini bosses.** A 10-question test on one sub-element, spread evenly across its question groups, with no feedback until the end. 8 of 10 passes (the real exams' 74%). Start one from the Skills screen. Results show per question group and never count toward full boss badges or skill mastery.
- **Badges.** Study streaks (7/30/100 days), building and maxing the outpost, passing and perfect boss battles and sub-element mastery for each pool, and a survivor badge for 30 straight days with Supplies above zero.

## Run it on Unraid

The container is a static site served by nginx. It holds no server-side state and needs no volumes.

**Option A: pull the published image (easiest).** Every push to `master` runs the tests, then builds and publishes `ghcr.io/cbarker777/wasteland-net:latest`. In Unraid, go to **Docker → Add Container** and enter:

| Field | Value |
|---|---|
| Name | `wasteland-net` |
| Repository | `ghcr.io/cbarker777/wasteland-net:latest` |
| Port | Container `80` → Host `8282` |

Then open `http://<unraid-ip>:8282`. To update, use **Check for Updates** on the Docker tab.

**Option B: docker compose.** From a checkout on the server:

```bash
docker compose pull && docker compose up -d
```

Or build locally with `docker compose up -d --build`.

**Option C: build from source with the update script.** Clone the repo onto the server, then after each new commit run:

```bash
bash update.sh
```

It pulls, rebuilds the image, and replaces the running container on port 8282.

## Optional: usage analytics with Umami

The container can report anonymous usage to your own [Umami](https://umami.is) instance. It's off unless you set these variables on the container (in Unraid: **Edit** the container → **Add another Path, Port, Variable…** → **Variable**):

| Variable | Example | |
|---|---|---|
| `UMAMI_SCRIPT_URL` | `https://umami.example.org/script.js` | Required to turn it on |
| `UMAMI_WEBSITE_ID` | `a1b2c3d4-…` | Required, from Umami → Settings → Websites |
| `UMAMI_DOMAINS` | `wasteland.example.org` | Optional: only count visits to this hostname |

It tracks screen views (as virtual pages like `/study` and `/boss`) and game events: `answer` (pool, sub-element, correct), `graduate`, `daily-goal`, `boss-battle` and `mini-boss` (score, passed), `build`, `daily-transmission`, `wasteland-event` (event, score, won), `morse-round` (kind, letters learned, score), `morse-send` (kind, key mode, WPM, letters learned, score), `badge`, `rank-up`, `pool-select`, `save-export`, `save-import`, and `save-reset`. It never sends names, call signs, question text, or anything typed. Umami is cookieless and the tracker respects Do Not Track.

## Install it on your phone and use it offline

Open the game over **HTTPS** (offline support doesn't work on a plain `http://<unraid-ip>` address), then:

- **iPhone:** in Safari, tap **Share → Add to Home Screen**, then open it from the icon once while online.
- **Android:** in Chrome, open the menu and tap **Add to Home screen** or **Install app**.

After that first visit the whole game works without a signal: every pool, diagram, and boss battle. It also opens from the saved copy if the server is down. New versions download the next time you open it online; if one doesn't appear, close the app fully and reopen it.

On iPhone the installed app keeps its own save, separate from Safari. To bring your progress along, use **Radio Log → Export save** in Safari, then **Import save** in the installed app. Deleting the icon deletes its save, so export a backup now and then.

## Your progress lives in the browser

No accounts, no sync. Progress is saved in the browser's `localStorage` for the address you open it at, so each browser or device keeps its own save. Use **Radio Log → Export save** to back it up, or to move it to another device with **Import save**. Clearing site data for the address erases the save.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # game logic + pool checks
npm run lint
npm run build
```

- `src/game/` holds all game rules as pure functions with tests: spaced repetition (`srs.ts`), rank and skills (`progression.ts`), the outpost (`outpost.ts`), Supplies, streaks, boss exam, badges, and save transitions (`save.ts`). Every tunable number is in `config.ts`.
- `src/data/pools/*.json` are generated from the official pools and should not be edited by hand.

### Updating the question pools

NCVEC publishes the pools and their errata at <https://www.ncvec.org/index.php/amateur-question-pools>. When a new errata comes out:

1. Save the new `.docx` in `pool-source/`.
2. Update that pool's entry in `POOLS` in `scripts/ingest-pool.ts` (`docx` and `version`).
3. Run `npm run ingest:pool`. It validates every question, group, and figure and fails loudly if anything is off.
4. Run `npm test` and commit.

The current General pool expires June 30, 2027 (General 2027 replaces it and runs to June 30, 2031), Extra on June 30, 2028, and Technician on June 30, 2030. A new pool may change its figures, so check each pool's `figures` list in the ingest script against the new diagrams.

Question pool text is public domain, published by the NCVEC Question Pool Committee.
