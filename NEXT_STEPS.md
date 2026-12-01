# Auralith: next steps, plan and suggestions (2026-12-01)

Ye file isliye hai ki trial khatam hone ke baad bhi pata rahe ki kya ho chuka hai, kya baaki hai, aur kis order mein karna hai.
Koi bhi naya session (Claude ya koi aur AI) pehle ye padhe: `CLAUDE.md` (rules, main folder mein, untracked), `PROJECT_CONTEXT.md` (poori history, §13 = UI v2 log), phir ye file.

---

## 1. Abhi kahan hain (state on 2026-12-01)

| Branch | Kya hai | Status |
|---|---|---|
| `main` | Live app (`auralith-snowy.vercel.app`). Har push to main = production deploy. | Phases 0–6.5.1 + 8 approved. 6b, 7, 9 READY FOR REVIEW. 10 IN PROGRESS. |
| `recommendations` | Post-v1 Recommendations: Radio, weekly mix, mood chips on Home (5 commits, last `b42df0d`). | WIP "(not approved)". Main folder isi branch par hai. |
| `redesign` | UI v2 "Aura Monolith" (worktree `.claude/worktrees/redesign`). | WIP "(not approved)", pushed to origin. |

UI v2 commits on `redesign` (sab "(not approved)"):
1. `8404c72` Foundation: one three.js stage canvas, aura colours from the cover, gsap director.
2. `1b8ae3c` Now Playing: 3D glass monolith, big title, glass dock.
3. `d2d2493` Home: Continue listening tile, tilt cards, Your files shelf.
4. `d7c2e15` Search: giant glass field, sliding pills, virtual results.
5. `ea4cf1c` Library: count-up header, 3D playlist wall, swipe piles, virtual history.
6. Review fixes commit (11 of 12 reviewer findings fixed; hash in `git log`).

Har step ke checks, CDP evidence aur UNVERIFIED list: `PROJECT_CONTEXT.md` §13 "Progress log".

---

## 2. Agla kaam, is order mein (recommended)

### Step A: UI v2 phone par dekho (sirf user kar sakta hai)
1. Laptop: `cd C:\Users\visha\Documents\Auralith\.claude\worktrees\redesign` → `npm run build` → `npx vite preview --host --port 4417 --strictPort`.
2. Phone (same Wi-Fi): `http://<laptop-LAN-IP>:4417` kholo (IP: laptop par `ipconfig` → IPv4).
   - Ya Vercel dashboard → project `auralith` → Deployments → branch `redesign` wala latest → Visit (agar Vercel ne branch preview banaya ho).
3. Check karo, har screen ka feel batao:
   - Now Playing: monolith swipe se next song, tap se play/pause, title animation, phone garam to nahi hota.
   - Home: Continue listening tile, cards scroll, Your files.
   - Search: "arijit singh" search, pills slide, list scroll smooth.
   - Library: playlist wall swipe, Liked/Local pile ko side mein phenko, History scroll.
   - Lock screen: song chala ke phone lock karo. Brave mein chalta rehna chahiye (Chrome YouTube ko lock par rokta hai, ye browser limit hai, `KNOWN_LIMITATIONS.md` §5).
4. Har screen: "approved" ya kya badalna hai.

### Step B: UI v2 ki baaki screens (v2 log mein sirf 5 steps the)
Ye screens abhi purane style mein hain ya sirf shared parts (Track rows, chips) se badli hain:
- Settings (`SettingsView` + sections)
- Playlist detail (`PlaylistView`)
- Spotify import (`SpotifyCollectionView`)
- Queue / Lyrics sheets, desktop right panel (video + queue), sidebar
- Onboarding / empty states
Suggestion: inhe ek "v2 pass 2" mein karo, same rules (glass, aura, Unbounded headings, < 150 lines, CDP shots, WIP commit).

### Step C: `recommendations` aur `redesign` ko jodna (hand merge)
Dono branch ye 5 files badalti hain: `FilterChips.tsx`, `HomeGreeting.tsx`, `HomeTrackCard.tsx`, `HomeView.tsx`, `PlayAgainRow.tsx`.
Recommended order:
1. Pehle `recommendations` approve karo (phone par Radio / mood chips check).
2. Phir `redesign` par `recommendations` merge karo (main par nahi), conflict haath se:
   - `HomeTrackCard`: v2 wala rakho (tilt + glare + `badge`), API same hai `{track, onPlay}`.
   - `HomeView`: v2 order rakho, uske "For you this week", mood chips, mix rows `SHELF_ROW` ke saath add karo.
   - `FilterChips`: v2 sliding pill rakho; mood chips agar ise use karte hain to wahi API.
3. Merge ke baad: tsc, lint, test, build, CDP Home check (`scratch/v2_home_check.mjs`), phone check.

### Step D: purane phases band karo (sirf user)
- Phase 9 (PWA/background), Phase 7 (cloud sync pairing), Phase 6b (crossfade): phone test + approval. Steps: `docs/test-plans/PHASE_9_DEVICE_TEST.md`, `PHASES.md`.
- Approval ke baad hi tag `phase-X-done`.
- Phase 10: user ke browsers par check (PC Chrome/Firefox, phone Firefox), phir release authorization. Laptop report: `docs/phase-reports/PHASE_10_LAPTOP_REPORT.md`.

### Step E: release
1. Sab approve → `redesign` (with recommendations) ko `main` mein merge. Sirf user ke "haan" ke baad.
2. Push to main = production deploy on Vercel. Live site check: alias → deployment id → commit sha (memory note).
3. Final tags.

---

## 3. User ke haath wale pending kaam (purane, `PROJECT_CONTEXT.md` §2 se)
- Brave bottom-bar check (`97c5be0`, 100dvh fix).
- BUG-009 phone re-check: menus, modals, volume slider.
- 5 orphan anonymous Supabase test users delete karne hain? (jawab pending)
- **Resonix live site abhi bhi Auralith code serve kar rahi hai.** Sirf user Vercel dashboard se sahi deployment promote kar sakta hai.
- BUG-034: `YOUTUBE_API_KEY` Vercel par nahi (user decision: abhi nahi). Baad mein add karna ho to bina code change ke ho jaata hai.
- Open P3 bugs: BUG-018, 019, 022, 023 (`BUGS.md`).

---

## 4. UI v2 follow-ups (technical, laptop par ho sakte hain)
1. `pulse()` in `src/motion/director.ts:77` unused hai: ya hatao ya like-button / track-change par use karo.
2. Main bundle 516.6 kB (164.8 kB gzip), Vite ki 500 kB warning ke upar. gsap main bundle mein hai. Option: gsap ko director ke saath lazy chunk mein daalo (first paint par chahiye nahi). Isse first load ~25 kB gzip kam ho sakta hai.
3. Large browser text size par virtual lists (VirtualRows ab font scale se height badhata hai): browser mein check nahi hua.
4. Unbounded font sirf Latin hai; Hindi titles Poppins Bold mein girte hain. Agar Hindi titles ka look kamzor lage to Devanagari display font socho (naya package nahi, Google Fonts CSS se).
5. Screen reader (TalkBack) se ek baar poora app: piles, wall, count-up sentence, recent-search remove.
6. Real phone performance: 60 fps, GPU garmi, battery. Agar garam ho to stage ka specks count / pixel ratio kam karo (`src/stage/`), ya mid-range phones ko tier `low` (sirf CSS gradient).
7. Desktop: right panel (video + queue) aur sidebar ko glass/aura style dena (spec §5 DESKTOP).

---

## 5. Suggestions / ideas (user ki marzi, pehle poochna)
- **React Bits "Fluid Glass" / "Silk"**: asli liquid-glass lens. Iske liye `@react-three/fiber` + `drei` chahiye (~50 kB+ gzip, sirf Now Playing par lazy). Abhi NOT approved.
- **Lyrics v2**: synced lyrics ko Now Playing par bade Unbounded lines mein, current line aura glow ke saath (gsap). Koi naya package nahi.
- **Queue v2**: drag-to-reorder glass list, swipe se remove + sonner "Undo".
- **Playlist cover collage**: playlist ke pehle 4 covers se 2x2 cover (wall par achha dikhega).
- **Recommendations + aura**: "For you" mix ka tile us mix ke pehle gaane ke aura mein glow kare.
- **Offline / PWA**: install prompt ka v2 look, offline banner glass style mein.
- **Release se pehle**: ek independent reviewer agent poore `main..redesign` diff par, phir Phase 10 security checklist dobara.

---

## 6. Rules jo kabhi nahi tootne (short; poori list `CLAUDE.md`)
- Repo sirf `wolf7373/Auralith`, git user `wolf7373`. Auralith code kabhi Resonix/Vynora mein nahi.
- WIP commits "(not approved)". Tags sirf user approval ke baad. Main par merge / production promote sirf user ke "haan" ke baad.
- Kabhi edit nahi: `src/adapters/*`, `src/hooks/useRepositionVideo.ts`.
- Naya npm package / install sirf pooch ke. Components < 150 lines, `App.tsx` < 80, no hex colours.
- YouTube audio kabhi extract/download nahi. Playing element par Web Audio nahi. Background tricks aur nahi.
- localStorage `again-gain-*`, `again_gain_search_history_v1`, IndexedDB `AgainGain_Vault` ke naam kabhi nahi badalne.
- Bina evidence PASS nahi; jo check nahi hua wo UNVERIFIED. CDP sirf supporting evidence, phone ka saboot nahi.
- `scratch/`, `tmp/`, `.env*`, keys kabhi commit nahi.

## 7. Verify commands (har change ke baad)
```
npx tsc -b
npm run lint -- --max-warnings 0
npm test
npm run build
git diff --stat src/adapters src/hooks/useRepositionVideo.ts   # khali hona chahiye
```
CDP scripts (main folder, gitignored): `scratch/v2_stage_check.mjs`, `v2_np_check.mjs`, `v2_home_check.mjs`, `v2_search_check.mjs`, `v2_library_check.mjs`. Shots: `tmp/redesign-v2/`.
