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
