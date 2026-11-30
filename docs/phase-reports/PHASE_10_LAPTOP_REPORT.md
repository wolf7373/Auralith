# Phase 10 — Laptop Report (End-to-End QA, Security & Release Readiness)

Date: 2026-11-30. Code at `a9c8780` (main, live on Vercel production). Laptop work only. Phone checks and release approval are the user's.

Status: **IN PROGRESS.** The laptop part is done. Phase 10 can't close until Phases 6b, 7 and 9 are approved and the user does the phone and browser checks.

---

## 1. Regression suite (raw)

| Command | Result |
|---|---|
| `npx tsc -b` | `TSC_EXIT=0` |
| `npm run lint -- --max-warnings 0` | `LINT_EXIT=0` |
| `npm test` | `Test Files 31 passed (31)`, `Tests 359 passed (359)`, `TEST_EXIT=0` |
| `npm run build` | `✓ built in 19.50s`, `BUILD_EXIT=0` (warning: 2 chunks > 500 kB minified, see §3) |
| `git diff --stat src/adapters src/hooks/useRepositionVideo.ts` | empty (this work changed no code) |

Full outputs are in `tmp/phase10/` (gitignored), in `tsc.txt`, `lint.txt`, `test.txt` and `build.txt`.

The Phase 1–9 manual checklists still need the user. Automated tests cover the logic only. **UNVERIFIED:** the per-phase manual checks on a real device.

---

## 2. Security / secrets audit

| Check | Result |
|---|---|
| Tracked env/secret files (`git ls-files`) | only `.env.example` (empty values). `.env.local` exists locally and is gitignored. It holds only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. |
| `src/ api/ supabase/ public/` grep (`service_role`, `sb_secret_`, `SUPABASE_SERVICE`, `sk_live/test`, `AIza…`, `ghp_…`, JWT `eyJ…`, `PRIVATE KEY`) | only 2 comment lines saying "never service_role" (`supabaseClient.ts:3`, `0001_cloud_sync.sql:7`) |
| Local `dist/` grep (same patterns + JWT-like strings) | 0 hits |
| Git history (`git log -p --all`) for `sb_secret_`, Google keys, JWTs | 0 added lines |
| Live JS (`auralith-snowy.vercel.app`, all first-load chunks) | 0 secret hits. Only `sb_publishable_…` is present, which is public by design and protected by RLS. |
| Vercel env (project `auralith`) | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable). No service_role or secret key. `securityIssues: []` |
| Server env use | `api/yt-search.js` reads `process.env.YOUTUBE_API_KEY` (server only, never `VITE_`) |

Verdict: **PASS.** No secret key is in the client, the repo, its history or the live bundle.

Findings, logged in BUGS.md:
- **BUG-034 (P2):** `YOUTUBE_API_KEY` is not set on Vercel, so `/api/yt-search` returns `503 {"error":"YouTube API key not configured on server"}`. Search works today through public instances, but production has no fallback if they block. The user must make the key; Claude does not type keys.
- **BUG-035 (P3):** the Phase 2 `harness.html` test page is deployed to production (`/harness.html` → 200). It contains no secrets. Removing it from production is proposed and needs the user's yes.

---

## 3. Bundle size (`npm run build`, gzip as Vite reports it)

First load (`index.html` script + modulepreload):

| Chunk | gzip |
|---|---|
| `antd-vendor` | 205.07 kB |
| `main` | 52.24 kB |
| `motion-vendor` (framer-motion) | 49.11 kB |
| `playerStore` | 26.71 kB |
| `filter` + `linkParser` + `vaultDb` | 3.87 kB |
| **JS total** | **~337 kB** (BUG-009 said ~290 kB, target < 200 kB) |
| CSS `main` | 11.32 kB |

Lazy chunks don't count toward first load. `StudioView` (137.88 kB gzip) loads only on `#/studio`. All assets together come to ~542 kB gzip.

Why it's big:
- antd is 61% of first-load JS. It comes from just 6 files: the 5 wrappers in `src/components/ui/` (ConfigProvider/theme, Input, Slider, Modal, Dropdown) plus a `MenuProps` type in `SleepTimerControl.tsx`.
- framer-motion is used in only 2 files.

Live cold load timing (`scratch/phase10_load_time.mjs`, laptop CDP, 390x844, 4x CPU slowdown, cache off). This is supporting evidence only, not a phone measurement:

| Network | First paint | App usable (greeting shown) | Transferred |
|---|---|---|---|
| slow 4G (1.6 Mbps, 150 ms) | 4.8 s | 4.8 s | ~400 KB |
| fast 4G (9 Mbps, 60 ms) | 2.0 s | 1.9 s | ~398 KB |

Repeat visits load from the service worker cache.

**Proposal (needs user decision):** replace the 5 antd wrappers with small components of our own, styled with the same CSS variables. That would cut first-load JS by about 205 kB (to roughly 130 kB) and save about 1 s on slow 4G. The risk is that sliders, modals and menus may look or behave slightly differently, so it needs a laptop and phone re-check. The other choice is to accept the current size and close BUG-009 as "accepted".

---

## 4. Live production smoke (cross-browser on the laptop)

`scratch/phase10_prod_smoke.mjs` (Chromium, CDP) and `scratch/phase10_firefox_smoke.mjs` (Firefox, WebDriver BiDi). Each run opens the live site, opens Search and searches "arijit singh".

| Browser (headless, desktop) | Loads | Manifest + SW | Search results | Console errors |
|---|---|---|---|---|
| Chrome (390x844 mobile emulation + touch) | yes ("Good morning") | yes / registered | 20 in 2.3 s | 3 × `403` from public instance `yt.chocolatemoo53.com` via `/api/search-proxy`. The app moved to the next instance (KNOWN_LIMITATIONS §1). |
| Edge (390x844 mobile emulation) | yes | yes / registered | 20 in 0.8 s | 0 |
| Firefox 161 (500 px window) | yes | yes / registered | 20 in 0.8 s | not captured (BiDi log not subscribed) |

Endpoints: `/` 200, `/manifest.webmanifest` 200, `/sw.js` 200, `/harness.html` 200 (BUG-035), `/api/yt-search` 503 (BUG-034).

Leftover test processes after the runs: `test browser procs: 0`, `test ports: 0`.

**UNVERIFIED:** the user's own PC Chrome/Firefox (headed, real profile), **phone Firefox**, phone Chrome and Brave.

---

## 5. BUGS.md: open P0 / P1

- **Open P0: 0. Open P1: 0.** Every P1 (BUG-001/002/003/024) is FIXED.
- Open: BUG-009 (P3, bundle), BUG-018 (P3), BUG-019 (P3), BUG-022 (P3), BUG-023 (P3), **BUG-034 (P2, new)** and **BUG-035 (P3, new)**.

---

## 6. Phase 10 checklist status

| Item | Status |
|---|---|
| Final regression Phase 1–9 | automated: PASS (above). Manual per-phase: **UNVERIFIED** (user). Phases 6b, 7 and 9 are READY FOR REVIEW, not approved. |
| Cross-browser (user's browsers: PC Chrome/Firefox, phone Firefox) | laptop headless Chrome/Edge/Firefox: PASS (supporting). User's own browsers + phone Firefox: **UNVERIFIED** |
| Real mobile + desktop testing | **UNVERIFIED** (user) |
| No hardcoded secret / service_role in client | **PASS** (§2) |
| Bundle optimized, load time acceptable | measured (§3). Above target. **Decision needed.** |
| No open P0/P1 in BUGS.md | **PASS** (0/0). New P2 BUG-034 is open. |
| User release authorization | pending |

## 7. What the user decides

1. BUG-034: make a YouTube Data API key and add it on Vercel, or leave search with no fallback.
2. BUG-009: replace the antd wrappers (smaller bundle), or accept the current size.
3. BUG-035: remove `harness.html` from production builds (yes/no).
4. Phone and browser checks for 6b, 7, 9 and 10, then approvals.

---

## 8. Follow-up after the user's decisions (2026-11-30, commits `5b04ab7`, `6465b7b`)

The user decided: fix BUG-009, fix BUG-035, accept BUG-034 (no key for now), and add search instances.

### 8.1 BUG-009: antd replaced with our own components

`antd` is uninstalled. `Slider`, `Modal`, `Dropdown` (+ `DropdownMenu`), `SearchInput` and `ConfigProvider` in `src/components/ui/` are now our own code, with the same props and CSS variables. The vaul `Drawer` left the `ui/index.ts` barrel, so vaul and radix load with the lazy `NowPlayingDrawer` chunk.

| First load (`npm run build`, gzip) | Before | After |
|---|---|---|
| JS | ~337 kB | **~180.5 kB** (main 128.44 + motion-vendor 52.10) |
| CSS | 11.32 kB | 11.82 kB |

`NowPlayingDrawer` (lazy, loads after first paint) is 24.37 kB gzip.

Live cold load (`scratch/phase10_load_time.mjs`, same settings as §3, deploy `dpl_8xsZRMNMcQA21PXkTMbbUG6QNwQ2` = `6465b7b`):

| Network | First paint | App usable | Transferred |
|---|---|---|---|
| slow 4G | 3.4 s (was 4.8 s) | 3.3 s (was 4.8 s) | 242 KB (was ~400 KB) |
| fast 4G | 2.0 s (same) | 2.0 s (same) | 240 KB (was ~398 KB) |

Fast 4G did not change, because with 4x CPU slowdown that run is limited by CPU, not network.

**Found and fixed during testing.** The first version of the menu closed the moment it opened while a song was playing. `useFollowAnchorAnimations` sends a synthetic `scroll` every frame during any animation, including the menu's own fade-in. Now the menu closes on scroll only when its trigger actually moved. A unit test fails on the old logic and passes on the new one. The hook's behaviour is logged as BUG-036 (P3).

**Checks** (headless Chrome over CDP, real mouse and touch events; output in `tmp/antd/`):

| Check | Preview build | Live |
|---|---|---|
| `bug009_ui_check.mjs` desktop 1366x800: search + Clear, track menu inside the viewport, Add to Playlist modal + Escape, outside click, sleep timer menu (15 min → `14:59`, Turn off), volume click at 25% → 0.2 | PASS, 0 console errors | PASS, 0 |
| same, mobile 390x844 touch: sleep timer menu inside the Now Playing drawer dialog; drawer stays open after a pick | PASS, 0 | PASS, 0 |
| `bug009_playlist_modal.mjs`: Create Playlist (autofocus, Enter creates, scroll lock released), Delete Playlist (backdrop click closes, Delete removes) | PASS, 0 | PASS twice, 0 |
| `phase10_prod_smoke.mjs` live search | n/a | PASS, 20 results, 0 errors |
| `bug009_firefox_slider.mjs`, headless Firefox 161: two `.auralith-range` inputs mounted on the real app page (the player bar only renders with a track), fill at 50% and 20% plus thumb drawn, ArrowLeft x5 moves 0.5 → 0.45 (screenshot `tmp/antd/firefox_range_injected.png`) | PASS (supporting: injected inputs, not the real player bar) | not run |

One live run of the playlist script found the Library page still blank 3.5 s after load, right after the deploy. Two probes and two reruns then loaded it in 1.0–1.6 s with no errors and no failed requests. The likely cause is the first fetch of the new lazy chunk, but this is **UNVERIFIED**.

Unit tests: `src/test/uiPrimitives.test.tsx`, 16 tests (11, plus 5 after the review in 8.5).

### 8.2 BUG-035: harness out of production

`vite.config.ts` rollup input is only `index.html`. `dist/` has only `index.html`. Live: `/harness.html` → **404**, while `/`, `/manifest.webmanifest` and `/sw.js` → 200. `npm run dev` still serves the harness.

### 8.3 BUG-034 accepted, search instances

There is no key for now, so the server fallback stays off. A key can be added later with no code change.

Instance probe (`scratch/instance_probe.mjs`, query "arijit singh"):
- Through the live proxy before the change, only **2 of 14** answered: `pipedapi.ducks.party` and `yt.chocolatemoo53.com`. The rest gave 403, 502, an empty 200, no DNS or an expired cert.
- Candidates tested: the 12 API URLs in the Piped docs list and 32 Invidious hosts. Two answered 3 out of 3 times from the laptop, and their thumbnails returned 200:
  - `api.piped.private.coffee`
  - `invidious.materialio.us`
- Both were added to `instances.ts` (3rd and 4th, so they are in the first wave) and to `api/_allowlist.js`. The parity test passes.
- After the deploy, through the live proxy: `ducks.party` OK, `api.piped.private.coffee` OK, `invidious.materialio.us` OK, `chocolatemoo53` 403 (it had worked an hour earlier). So right now **3 of 16** answer, and 2 of those 3 are the new ones.
- **Risk:** search depends on a few public instances and has no fallback.

### 8.4 Verify

| Check | Result |
|---|---|
| `npx tsc -b` | exit 0 |
| `npm run lint -- --max-warnings 0` | exit 0 |
| `npm test` | 32 files, 375 tests, all passed (after the review fixes in 8.5) |
| `npm run build` | exit 0 |
| `git diff --stat src/adapters src/hooks/useRepositionVideo.ts` | empty |

Line counts:

| File | Lines |
|---|---|
| `Dropdown.tsx` | 132 |
| `DropdownMenu.tsx` | 94 |
| `menuScroll.ts` | 9 |
| `Modal.tsx` | 126 |
| `Drawer.tsx` | 39 |
| `SearchInputBar.tsx` | 132 |
| `Slider.tsx` | 63 |
| `SearchInput.tsx` | 51 |
| `ConfigProvider.tsx` | 20 |
| `SleepTimerControl.tsx` | 123 |
| `NowPlayingDrawer.tsx` | 148 |
| `Track.tsx` | 119 |
| `App.tsx` | 78 |

### 8.5 Independent review and fixes

A separate reviewer agent read `git diff 27506b1..6465b7b`. It found no blocker. It flagged 2 likely bugs, 6 minor issues and some nits.

| Finding | Status | Evidence |
|---|---|---|
| Sleep timer menu inside the drawer opens upward under the video in video mode (the video is drawn above the drawer) | Reproduced at 390x844 ("Sleep Timer" label and "15 Minutes" under the video, `tmp/antd/drawer_video_menu_before.png`). Fixed: new `avoid` prop on `Dropdown`, SleepTimerControl passes `#video-nowplaying-anchor`. The menu stays below the video and inside the dialog box, and scrolls in the room left. | `bug009_drawer_video_menu.mjs`: no overlap, inside the drawer, touch swipe scrolls the menu (scrollTop 0 → 76) and it stays open. PASS |
| Scroll close used a rect measured during the press animation, so a later scroll could close the menu | Fixed: only a trusted scroll of a box that holds the trigger closes it (`menuScroll.ts`) | `bug009_ui_check.mjs` desktop wheel and mobile touch drag on the results close the menu; the sleep menu is still open 1.5 s into playback. PASS |
| Escape with a menu open closed the whole drawer | Fixed in `Drawer.tsx` (`onEscapeKeyDown`) | Escape 1 closes the menu, Escape 2 the drawer. PASS (the old build was not re-run) |
| Focus lost after a modal opened from a menu item | Fixed: picking an item focuses the trigger first | After Add to Playlist + Escape, focus is on "Options for …". PASS (desktop + mobile) |
| Escape focused PressScale's wrapper div; Tab in the menu dropped focus | Fixed | unit tests |
| Enter ran the search twice; no IME guard on the container | Fixed: one Enter path with an `isComposing` check | unit test |
| Scroll lock with two modals closing out of order | Fixed: shared counter | unit test |
| Nits | `touch-action: pan-y` on the slider; group label named. Left as is: no visible slider tooltip, no tap-to-jump on iOS range, ArrowDown on the trigger, scrollbar compensation, menu a few px off when measured mid press-animation | |

The 5 new unit tests fail on the old code and pass on the new. Checks above ran on the preview build, with 0 console errors.

### 8.6 UNVERIFIED

- On a real phone (Chrome and Brave): how the menus, modals, volume and seek sliders feel, and whether the menu stays open inside the drawer.
- How the slider looks in Safari, and in Firefox on the real player bar (headless Firefox checked only injected inputs with the same CSS).
- The user's own browsers.
- Release authorization.
