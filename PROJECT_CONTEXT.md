# PROJECT_CONTEXT.md — Auralith: everything a new agent needs

Last updated: 2026-11-30 (HEAD `a9c8780` plus the Phase 10 docs commit). This file is the handoff. Read it first, then `CLAUDE.md` (standing rules), `PHASES.md` (board), `BUGS.md`, `KNOWN_LIMITATIONS.md` and `SPEC.md`.

Sister projects (same owner, separate repos, never mix them):
- `C:\Users\visha\Documents\Resonix\PROJECT_CONTEXT.md`
- `C:\Users\visha\Documents\Vynora\PROJECT_CONTEXT.md`

A short summary of each is in §11.

---

## 1. What Auralith is

Auralith is a personal music web app (PWA). It plays:
- **full YouTube songs** through the official IFrame player;
- **the user's own audio files**, stored in an IndexedDB "vault" and playable offline.

It also has:
- synced lyrics (LRCLIB);
- playlists, liked songs and history;
- Spotify/YouTube link import (metadata only);
- cross-device sync with a pairing code (Supabase, no login);
- a 3D visualizer Studio (Three.js);
- crossfade for local files.

It is the third attempt, after **Resonix** and **Vynora**. SPEC §6 lists their bugs as regression guards REG-01..12.

- Old name: "Again-gain". The storage keys still say `again-gain-*` and `AgainGain_Vault`, and must **never be renamed**.
- Live: https://auralith-snowy.vercel.app (Vercel auto-deploys `main`).
- Repo: `wolf7373/Auralith`, local `C:\Users\visha\Documents\Auralith`.

The user is the only developer and tester. They write Hinglish and want short, plain Hinglish replies. Claude does all laptop work. The user does phone tests from short numbered steps.

---

## 2. Current state (2026-11-30)

| Phase | What | Status |
|---|---|---|
| 0 – 6.5.1 | spec → foundation → playback → UI → search → lyrics → controls → library/vault → Now Playing redesign → "Video dekho" | APPROVED, tagged `phase-X-done` |
| 8 | 3D Studio | APPROVED, tagged `phase-8-done`. Hidden from the nav afterwards (user decision, `92df8e5`); `#/studio` still works. |
| 9 | PWA, MediaSession, lifecycle, background keep-alive | READY FOR REVIEW (phone checks pending). Background blocker resolved as a browser limit (§7). |
| 7 | Cloud sync (Supabase, pairing code) | READY FOR REVIEW (phone pairing check pending) |
| 6b | Crossfade, local files only, off by default | READY FOR REVIEW. Phone steps were sent to the user, no result yet. |
| 10 | QA, security, release | IN PROGRESS. Laptop part done: `docs/phase-reports/PHASE_10_LAPTOP_REPORT.md` |
| Post-v1 | Recommendations (SPEC module I) | BACKLOG |

The user set the phase order after 6.5.1: **9 → 7 → 8 → 6b → 10**.

Waiting on the user:
1. Phone tests and approval for 6b, 7 and 9.
2. Brave bottom-bar check (`97c5be0`, 100dvh fix).
3. BUG-034: ACCEPTED (2026-11-30): no key for now, fallback off. A key can be added later with no code change.
4. BUG-009: FIXED (2026-11-30): antd replaced, first-load JS ~180.5 kB gzip. Needs a phone re-check of menus, modals and the volume slider. An independent review found the sleep timer menu hidden under the video in the drawer, plus focus/Escape/Enter issues. All are fixed and CDP-checked (BUGS.md BUG-009, report §8.5).
5. BUG-035: FIXED (2026-11-30): `harness.html` out of production builds.
6. Delete 5 orphan anonymous Supabase test users? (asked, no answer yet)
7. Search instances: done 2026-11-30. Only 2 of 14 answered; 2 working ones added (BUG-034 notes).
8. Phase 10 checks on their own browsers (PC Chrome/Firefox, phone Firefox), then release authorization.
9. **Resonix live site still serves Auralith code** (see §8, mistake 1). Only the user can promote the right deployment.

---

## 3. Hard rules (full list in `CLAUDE.md`)

**Git and repos**
- Repo `wolf7373/Auralith`, remote `origin`, git user `wolf7373`.
- Show repo + remote + user before every commit or push.
- Each project commits and pushes only to its own repo: Auralith → Auralith, Resonix → Resonix, Vynora → Vynora.

**Commits and tags**
- WIP commits end with `(not approved)` plus the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never commit `scratch/`, `tmp/`, `.env*`, secrets or keys. `CLAUDE.md` is untracked; commit it only if asked.
- Tags are only `phase-X-done`, and only after the user approves the phase themselves.

**Code limits**
- Protected files: `src/adapters/*` and `src/hooks/useRepositionVideo.ts`. If a cause is there, report the exact line and a proposal.
  - User-approved exceptions so far: `getMediaElement()` (Phase 8); the Phase 6b crossfade changes in `LocalAudioAdapter`, `PlaybackAdapterManager` and `types.ts`.
- No new npm packages, and no installs on the machine (adb etc.) without asking.
- Components < 150 lines; `App.tsx` < 80 lines.
- No hardcoded hex colours in components; use `var(--...)`.
- Never rename `again-gain-*`, `again_gain_search_history_v1` or the IndexedDB `AgainGain_Vault`.

**Product limits**
- Never extract or download YouTube audio. Offline storage is only for files the user owns.
- Background playback: the keep-alive exists by user decision (2026-11-29). No new tricks without asking.
- Supabase: never disable RLS. No service_role key in the client or on Vercel.

**Honesty (REG-12)**
- No PASS without evidence. Anything not checked is written **UNVERIFIED**.
- Desktop/CDP emulation never proves phone behaviour.

**Before asking for phase approval**
- Run an independent reviewer agent on the phase diff.

---

## 4. Stack and architecture

**Stack**
- React 19, TypeScript strict, Vite, Zustand 5, Tailwind 4.
- No antd (removed in Phase 10, BUG-009). Slider, Modal, Dropdown and SearchInput are our own components in `src/components/ui/`.
- framer-motion, vaul (drawer), lucide-react, three 0.187.
- Vitest + jsdom, ESLint.
- Serverless functions in `api/` (Vercel).

**Core rules from SPEC §2**
- Exactly one audio source at a time.
- A track advances only on the player's real `ended` event, never on `currentTime >= duration`.
- The YouTube iframe is a singleton that is never unmounted.
- `App.tsx` stays thin; state lives in focused stores.

| Area | Where |
|---|---|
| Playback engine | `src/adapters/`: `PlaybackAdapterManager` (one active adapter, tokens), `YouTubeAdapter` (singleton iframe), `LocalAudioAdapter` (HTML5 audio; two elements for crossfade). Protected. |
| Stores | `src/stores/`: `playerStore` (playTrack, resolver, 6 s timeout), `queueStore` (next/prev, shuffle, repeat, offline advance), `libraryStore`, `uiStore`, `sleepStore`, `settings`, sync state |
| Search | `src/services/search/`: public Piped/Invidious instances raced in waves (`instanceWaves.ts`, `instances.ts`, health), `/api/search-proxy`, YouTube Data API fallback (`youtubeApiProvider.ts` → `/api/yt-search`), Spotify/YouTube link parsing, history, suggestions |
| Official video | `src/services/playback/videoResolver.ts`: finds the official music video; film-cut/"- Topic" rules; "Video dekho" |
| Lyrics | `src/services/lyrics/`: LRCLIB, captions, roman/script detection, transliteration, video-version offset |
| Vault | `src/services/vault/` + `vaultDb`: user audio in IndexedDB `AgainGain_Vault` |
| Sync | `src/services/sync/`: `supabaseClient.ts` (anon key only), `pairingCode.ts`, `syncEngine.ts`, `syncItems.ts`; hook `useCloudSync.ts` |
| Background / lock screen | `src/hooks/useBackgroundKeepAlive.ts` (silent anchor + wake lock + resume-on-hidden-pause, max 3 tries), `useMediaSession.ts`, `services/background/backgroundKeeper.ts` |
| PWA | `public/manifest.webmanifest`, `src/pwa/sw.template.js` (SW built by a Vite plugin in `vite.config.ts`; harness excluded), `serviceWorkerUpdate.ts` (update toast) |
| Studio | `src/components/studio/` (3 scenes, 2D fallback, honest badge "Live FFT" vs "Beat Simulation"), lazy chunk |
| Crossfade | `src/services/playback/crossfadePlan.ts`, `SettingsCrossfadeRow.tsx`, adapter/manager hooks |
| Serverless | `api/proxy.js`, `api/search-proxy.js` (allowlist `api/_allowlist.js`), `api/yt-search.js`, `api/yt-videos.js` (unused by src) |
| DB | `supabase/migrations/0001–0004`, `supabase/tests/rls_check.sql` |
| Docs | `SPEC.md`, `PHASES.md`, `BUGS.md`, `KNOWN_LIMITATIONS.md`, `docs/phase-reports/`, `docs/test-plans/PHASE_9_DEVICE_TEST.md` |

---

## 5. Infra (names only, no secret values)

**GitHub**
- `wolf7373/Auralith`, branch `main`.

**Vercel**
- Team "vishals-projects" (`team_Q1L1za7rpt2GunMIwomHupsz`).
- Project `auralith` (`prj_UkEjLyJNzteTt0pbuj9MTPbxIfdd`), domain `auralith-snowy.vercel.app`. Every push to main deploys to production.
- Env:
  - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key, public by design).
  - `YOUTUBE_API_KEY` is **not set** (BUG-034).
- Claude's Vercel access went through the Vercel MCP; team access first needed SSO approval. `request_promote` was blocked by permissions once. Don't work around it; ask the user to use the dashboard.

**Supabase**
- Project "Auralith", ref `koukkvfzevdoexjtmnyg`, region Seoul.
- Anonymous sign-in is enabled. It was off at first and returned 422 until the user turned it on.
- Migrations 0001–0004 are applied. RLS check: 24/24 on the live project.

**Local env**
- `.env.local` (gitignored) holds the two `VITE_SUPABASE_*` names. `.env.example` lists the names with empty values.

**Search**
- Public instances are flaky; in Phase 6.5 runs only 2 of 14 answered. On 2026-11-30, `yt.chocolatemoo53.com` returned 403 through the proxy and the app fell back.

---

## 6. History (56 commits, 2026-10-31 → 2026-11-30)

| Date | What happened (commits) |
|---|---|
| Oct 31 | Phase 0 spec/phases/bugs (`502c831`, `b7dcd61`); Phase 1 foundation (`61d16db`) |
| Nov 2 | Phase 1.5 background spike on the real phone (`622d6dd`); Phase 2 playback engine + harness page (`483ad11`); Phase 3 UI shell (`552abbb`); 3b motion (`6e9e370`) |
| Nov 4 | 3c design (`f36c67d`); Phase 4 search + official video resolver (`720fb98`); Phase 5a lyrics (`2d0326e`) |
| Nov 5–6 | 5a.1 fixes and perf; Phase 5b controls, sleep timer (`ff5360f`) |
| Nov 7–9 | Phase 6 library, vault, load-more, deploy prep (`3c9c29a`); proxy rate limit |
| **Nov 12** | **Mistake: `0c52618` "chore: rename app to Resonix"**, and Phase 6.5 WIP got pushed into the **Resonix** repo (§8) |
| Nov 15–16 | Phase 6.5 WIP rounds 1–2 (`986b3ac`, `edc7daa`) |
| Nov 18 | `abc3c7a` branding corrected back to Auralith |
| Nov 24–25 | Phase 6.5 rounds 3–9: video on first play (BUG-024 real root cause found in round 5), poster until first frame, film-cut/Topic rules, drawer video. Approved (`402556d`). 6.5.1 "Video dekho" approved (`7d5b657`) |
| Nov 26 | Production API routing (`3aff899`); staggered search waves + query cache (`6ebdd3e`); Phase 9 PWA, MediaSession, lifecycle (`188eb03`) |
| Nov 29 | Phone background diagnosis; device guidance docs (`083a846`, `69d5d7f`); keep-alive by user decision (`9ecddeb`, review fixes `21fabeb`). Phase 7 sync (`e02dd73`, `f024913`, `6c68bb9`, `ce9f488`, review fixes `89e6df9`). Frozen-notification fix (`fa2fc7b`); mobile 100dvh fix (`97c5be0`) |
| Nov 30 | Chrome root cause doc (`8ca04a2`). Phase 8 Studio (`2f385e0`, review fixes `ee4cdd5`, phone report `0bceeb6`), approved (`c93318f`). Studio hidden from nav (`92df8e5`). Phase 6b crossfade (`78a47ca`, review fixes `a9c8780`). Phase 10 laptop audit. |

Tags: `phase-0-done`, `1`, `1.5`, `2`, `3`, `3b`, `3c`, `4`, `5a`, `5b`, `6`, `6.5`, `6.5.1`, `8` (each `phase-X-done`).

---

## 7. Where it got stuck (blockers) and how each ended

1. **Background / lock-screen playback (Phase 9 blocker, Nov 26–30)**
   - What the user saw: music stopped on lock in Chrome and Brave.
   - The laptop CDP repro (`188eb03`) proved no app code calls pause while the page is hidden.
   - Phone tests:
     - Chrome pauses **YouTube** on lock.
     - **Local audio keeps playing** on lock (LAN and Vercel).
     - **Brave plays YouTube** on lock.
   - Root cause, from Chromium source (`WebMediaPlayerImpl::ShouldPausePlaybackWhenHidden`): Android Chrome pauses any media with a video track when the page is hidden. The YouTube iframe is video, so app code can't fix it. Brave turns that off.
   - Chrome "Desktop site" tip: press ▶ in the notification once, and it then keeps playing on lock (user report). The installed PWA also stopped.
   - The keep-alive was added at the user's request (Nov 29) and helps only in some cases.
   - **User decision (Nov 30): leave it as is.** Docs: `KNOWN_LIMITATIONS.md` §5, SPEC Known Limit 5.
2. **Video not showing on first play (Phase 6.5, BUG-024)**: took 9 rounds. Early rounds patched symptoms; the real root cause came in round 5. Lesson: prove the root cause first.
3. **Flaky public search instances**: still open by nature. Mitigated by staggered waves, a query cache, a Retry button and the server fallback. The server fallback is off until BUG-034 is fixed.
4. **Phase 7 sync**:
   - A jsonb key-order bug and a "Syncing…" pill that never finished. Fixed with a 15 s timeout and by dropping empty groups.
   - Anonymous sign-in was disabled in Supabase at first.
   - The reviewer found 1 blocker + 7 should-fix items, all fixed in `89e6df9`.
5. **Frozen notification**: a YouTube song frozen in the background showed "playing" with a dead button. It is now marked paused after 6 s (`fa2fc7b`). Phone check UNVERIFIED.
6. **Bottom bar hidden under the Brave toolbar**: `100vh` → `100dvh` (`97c5be0`). Phone check UNVERIFIED.

---

## 8. Mistakes and lessons (don't repeat these)

1. **Auralith code went into the Resonix repo and is still live there.**
   - What happened:
     - Around Nov 12–16 a session renamed Auralith to "Resonix" (`0c52618`) and pushed Phase 6.5 WIP (`986b3ac`, `edc7daa`) to `wolf7373/Resonix`.
     - Vercel project `resonix` auto-deployed it, so `resonix-one.vercel.app` showed the Auralith UI. It also had no manifest, so the app could not be installed.
     - User, Nov 29: "tune auralith vala resonix main push kar diya resonix ka sara ui vgrh hat pura sytem hi chnage kar diya".
   - Fixes so far:
     - GitHub Resonix `main` was restored to `279fc6a` (the real Resonix).
     - On Nov 29 the user was told to promote that deployment, and the live check was called fixed.
   - **That check was wrong.** It looked for "Good morning" and no "Auralith" text, but Auralith also says "Good morning" and the renamed build says "Resonix".
   - Checked properly on Nov 30 with the Vercel alias API: `resonix-one.vercel.app` still points to `dpl_61S1GQsGigyXKQXgS4LPYW7D6pjc` = commit `edc7daa` (Auralith code). The correct deployment, `dpl_GFGzpeTAcS7JoemLy4UGTKu4F26v` (`279fc6a`), is READY but not promoted.
   - Only the user can promote it: Vercel dashboard → resonix → Deployments → that deployment → "Promote to Production" (or Instant Rollback).
   - Lessons:
     - Before any push, check `git remote -v` and the folder.
     - Verify a deployment with **alias → deployment id → commit sha**, not with page text.
2. **Wrong branding**: Auralith was renamed to Resonix by mistake and corrected on Nov 18 (`abc3c7a`). Never rename the app or its storage keys.
3. **Wrong-session paste (Nov 25)**: a Phase 6.5 round prompt was pasted into a Resonix session. Every session should first check the working folder and repo.
4. **Misleading phone test page**: the BG TEST and BG YT buttons overlapped, so the user's first "tone" test actually played YouTube. Phone test pages need one big button per test and visible state.
5. **Weak verification**:
   - Phase 2 BUG-001: adapters were registered only in the harness and tests, so the real app played nothing.
   - Several early "pass" claims came from store state rather than the real player (BUG-018, BUG-019 remain as notes).
   - Always test the real entry point and the preview build.
6. **Old test encoded a bug**: `phase6_fixes` expected the offline queue to advance without loading the vault file. It was fixed in 6b (`a9c8780`), and the test now expects `playerStore.playTrack`. When a test blocks a fix, check whether the test encodes the bug.
7. **Config that never got set**: the user's Vercel env set didn't save, so Claude set the Supabase env and redeployed. `YOUTUBE_API_KEY` was never set at all (found in Phase 10, BUG-034). Check live endpoints, not just the code.
8. **Blocked actions**: pushing to Resonix and Vercel `request_promote` were refused by permissions. Report it and let the user do it; never work around a block.

---

## 9. How to verify (run before saying "done")

```
npx tsc -b
npm run lint -- --max-warnings 0
npm test                         # 31 files / 359 tests on 2026-11-30
npm run build
git diff --stat src/adapters src/hooks/useRepositionVideo.ts   # must be empty unless the user approved
```

Also give line counts for the components you touched, and confirm 0 leftover test Chrome processes and ports.

**Browser checks**
- Scripts go in `scratch/` (gitignored), output in `tmp/`.
- Harness: `scratch/lib/launchChrome.mjs` (muted headless Chrome over CDP; takes `chromePath` for Edge) and `launchChromeAutoplayBlocked.mjs`.
- Firefox: `scratch/phase10_firefox_smoke.mjs` (WebDriver BiDi, no packages).
- Production smoke: `node scratch/phase10_prod_smoke.mjs [url] [query]`. Load time: `scratch/phase10_load_time.mjs`.
- Test against the preview build: `npm run build`, then `npx vite preview --port N --strictPort`.
- Mobile emulation: CDP `setDeviceMetricsOverride` 390x844 + touch.
- Public instances are flaky; press Retry before calling search broken.

**Phone**
- The user does it by hand. Give short numbered steps (URL, what to tap, what to report).
- Don't push adb or USB debugging; installs need permission.
- The control page for background tests is `scratch/bg-control/` (port 5240).

---

## 10. Known limits (summary; details in `KNOWN_LIMITATIONS.md` and SPEC §8)

1. Public search instances are flaky.
2. Video-version lyrics can be ~12 s off.
3. The 6 s resolver timeout is tested only in jsdom.
4. One unexplained 357 ms chunk stall was seen in a preview build.
5. Chrome mobile pauses YouTube on lock (browser behaviour); local audio and Brave are fine.
6. Sync has no login; the device is the identity.
7. Studio: Live FFT is opt-in and local-only; YouTube gets Beat Simulation.
8. Crossfade is local-only and off by default; there is none on iPhone (read-only volume).
9. YouTube Data API quota is ~100 searches/day (BUG-023).

---

## 11. Sister projects (short; full files in each repo)

**Resonix** (`wolf7373/Resonix`, `C:\Users\visha\Documents\Resonix`)
- The first app (Oct 17 – Nov 3, 39 commits, HEAD `279fc6a`). React 19 + Vite 6 + antd 5 + three + Supabase.
- It has a 121 KB monolithic `App.tsx`. Its bugs became Auralith's REG guards: premature track cut, sync between phones, iframe unmount, audio overlap, fake FFT.
- Live `resonix-one.vercel.app` **still serves Auralith code** (§8, mistake 1).
- The user has 31 uncommitted files there; don't touch them.
- Branch `background-keepalive` (`3a9685c`, worktree `Documents/Resonix-bg`) fixes the broken silent-audio anchor. It is not pushed; the push was blocked.

**Vynora** (`wolf7373/Vynora`, `C:\Users\visha\Documents\Vynora`)
- The second app (Oct 29 – Nov 24, 21 commits, HEAD `b371f9e`). React 19 + Vite 8 + Tailwind 3 + three + Supabase + vite-plugin-pwa.
- Liquid-glass UI, ambient backgrounds, a singleton YouTube player with a silent loop + wake lock.
- Live `vynora-ruby-five.vercel.app`.
- Background: direct (saavn CDN) tracks play on lock; YouTube tracks stop (the same Chrome limit).
- The only uncommitted file is `dev-dist/sw.js` (generated).

---

## 12. Words the user uses

| Word | Meaning |
|---|---|
| "Video dekho" | Watch the full official video when it's a film cut (6.5.1) |
| "Audio par chalao" | Switch to the audio version so lyrics line up |
| "Official video nahi mila" | Chip shown when no official video is found |
| "approved" | The user's own manual check passed; only then tag |
| "continue Phase N" | Work on your own until you need the phone, an install or an approval |
| "laptop wala kaam" | Everything Claude can do without the phone |

---

## 13. UI v2 "Aura Monolith" (branch `redesign`, started 2026-12-01)

**Why:** the user rejected the v1 redesign. Their words: "ui acha ni lga ... alag alag libraries use kriyo ek nhi". They want a completely new direction: 3D, motion graphics, the best library for each job, nothing sloppy.

**Spec:** `tmp/redesign-v2/ui-prompt.md` in the main folder (gitignored). The user checked an outside review of it, and its fixes are folded in below.

**Where the work happens:**
- Worktree `C:\Users\visha\Documents\Auralith\.claude\worktrees\redesign` on branch `redesign`.
- The main folder stays on `recommendations` for the other session. Never switch its branch.
- `.claude/worktrees/` is hidden through `.git/info/exclude`.

**Decisions (user, 2026-12-01):**
- Add `gsap` 3.15.1 as the motion controller. The user asked "gsap with motion controller", then "start kar de banana". The license is Standard "no charge", and the SplitText, Flip, Draggable and Inertia plugins are included.
- No `@gsap/react`. A small `gsap.context()` hook does the same job.
- Animated background on every screen: the user's words are "background main bhi kuch".

**Architecture:**

| Area | Plan |
|---|---|
| Canvas | **One** three.js canvas behind the whole app (the "stage"): aura fluid + 3 depth layers of light specks + the glass monolith on Now Playing. No second WebGL canvas. `ogl` is no longer needed for the background. |
| First paint | A CSS gradient made from `--aura-*`. three.js loads lazily after idle, then the canvas fades in. |
| When the canvas stops | Tab hidden, 10 s on pause, or reduce-motion on. Low tier or failed WebGL gets the CSS gradient only. Cap: 30 fps, pixel ratio up to 1.5. |
| Glass | A custom shader: fresnel, refraction of the cover, and the aura function evaluated in the same shader. No `MeshPhysicalMaterial` transmission, which costs an extra render pass on phones. |
| Aura colours | fast-average-color on 3 regions of the cover, made vivid (HSL lightness 58-72%). They go to `--aura-1/2/3`, which are `@property` registered so the CSS fades over 600 ms, and to the stage state, which GSAP tweens. |
| Motion director | `src/motion/director.ts`, GSAP timelines. It runs track change, screen mood, and play/pause "breath". Every new track change kills the previous timeline first (rapid Next). Framer Motion keeps gestures and layout. Rule: one element, one library. |
| No re-renders | Shader values live in a plain mutable object read by the render loop. They are not React state. |
| No audio reaction | Nothing in the visuals reads audio. They react to app state only (track, play/pause, progress, screen, typing). This protects lock-screen playback. |
| Video mode | The monolith turns edge-on and fades out. The flat video frame (`#video-nowplaying-anchor`) takes its place. `useRepositionVideo` is not touched. |
| Library | The 3D gallery is CSS 3D DOM (tappable, keyboard), top 8 playlists + an "All playlists" list. The Stack shows the top 5 + "See all". |
| Fonts | Unbounded (titles, Latin only) + Poppins (UI and Devanagari). Hindi titles fall back to Poppins Bold. Titles: 2 lines max, size shrinks with length. |
| Thumbnail CORS | `i.ytimg.com` sends `Access-Control-Allow-Origin: *` even without an Origin header (curl 2026-12-01), so the cache trap from the review does not apply. The colour and texture loader still falls back to the default aura on any error. |
| Contrast | Glass panels keep a dense dark scrim, so secondary text stays at least 4.5:1 over a bright aura. |
| Gyroscope | Phone-tilt parallax is optional. Pointer parallax is the main one. |

**Order:**
1. Foundation (tokens, fonts, aura colours, stage, director).
2. Now Playing.
3. Home.
4. Search.
5. Library.

After each one: checks, before/after shots, WIP commit "(not approved)", push.

### Progress log
- 2026-12-01: worktree created and `gsap` added. Plan written (this section).
- 2026-12-01: **Foundation done** (WIP commit). New: `src/stage/` (stageState, auraShader, specks, monolithShader, coverTexture, monolith, stageRenderer, AuraStage) and `src/motion/` (director with GSAP, useStageSync). `AmbientBackground` deleted; NowPlayingView lost its own gradient (the stage is behind every screen now). App root is transparent; header, nav, main row and player bar carry `np-hide` (they fade when the mobile Now Playing sheet opens). Phones get tier `medium` (only <= 2 GB RAM or < 4 cores get `low`). Checks: tsc 0, lint 0, tests 38 files / 404 green (new `auraStage.test.ts`: palette, rapid-Next flip, moods, CSS vars, pause breath), build OK. Bundle: main 514 kB (164 kB gzip, now has gsap); three is a lazy chunk (532 kB / 132 kB gzip) + stageRenderer 15 kB / 6 kB gzip, loaded after first paint. CDP check (`scratch/v2_stage_check.mjs`, SwiftShader): canvas starts on desktop (tier high, 1366x800) and mobile (tier medium, 487x1055), aura colour read from the cover, no console errors, draws stop ~10 s after pause (0 draw calls between 18 s and 20 s). Shots: `tmp/redesign-v2/stage-foundation/`. UNVERIFIED: real phone GPU cost/heat, lock-screen playback with the stage (the loop stops when hidden, but only the phone can prove it).
- 2026-12-01: **Now Playing done** (WIP commit). New: `MonolithCard` (the cover slot: with the stage live it only hands its screen box to the 3D glass slab; swipe turns the slab and skips past 60 px / 300 px/s, tap plays/pauses, Enter/Space too; without the stage it is a flat glass card with a CSS tilt), `NowPlayingHeadline` (big Unbounded title, words rise in with GSAP SplitText by words, so Devanagari stays joined; a sr-only `h2` keeps the whole title for screen readers and tests), `NowPlayingActions` (like with a spark burst, add to playlist, sleep, share, video on/off), `useArrowKeySkip` (shared with SwipeableMediaCard). Mobile sheet is a new `Drawer variant="immersive"`: full height, no backdrop, the aura shows through under a dark scrim on the lower half; the app shell fades (`np-hide`). Transport is a glass dock with a Chalk play button glowing in `--aura-1`. Desktop page: same slab (Cover art) or the video, same headline. Fixes on the way: the slab swaps its cover straight away when no flip is running (same song, video/audio switch); the stage loop wakes on pointer, scroll (only while the slab shows) and resize; `TrackArtwork` steps down from `hq720` when YouTube sends its 120x90 grey placeholder (a 404 that still decodes). Checks: tsc 0, lint 0, tests 39 files / 409 green (new `nowPlayingV2.test.tsx`: keys, slot hand-over, fallback card, headline heading, video switch), build OK, protected diff empty. Bundle: main 514 kB / 163 kB gzip (same as Foundation), NowPlayingDrawer chunk 77 kB / 25 kB gzip. CDP check (`scratch/v2_np_check.mjs`, SwiftShader): mobile 390x844 slot live 257x314, swipe right → Next (title Shape of You → Despacito) with the slab mid-turn and the aura turning from blue to warm red, tap on the slab → Play then Pause ~1.6 s later (YouTube start time), video switch → slot gone, video anchor present, back to cover → slot live again; reduced-motion → flat card with the cover; desktop 1366x800 Cover art → slot live 272x332, ArrowRight → Next; 0 console errors in every mode. Shots: `tmp/redesign-v2/nowplaying/` (before: `tmp/redesign/nowplaying/`). UNVERIFIED: swipe feel and slab smoothness on the real phone, GPU heat, lock-screen playback with the sheet open.
- 2026-12-01: **Home done** (WIP commit). Order: greeting (big Unbounded h1 + नमस्ते line), "Continue listening" tile (a small glass monolith turned in 3D with the cover, aura gradient border and glow, real position as a glowing line with times, Chalk Resume/Pause + like; Quick imports takes its place first when nothing was ever played), Play again, Liked songs (shelf of 12 + "All N" card, Shuffle kept), new **Your files** (vault files newest first, up to 12, real format chip from the file, drawn cover: aura gradient turned to a hue from the id + the first letter; hidden when the vault is empty; See all → Library local tab), Quick imports (glass panel). New `HomeTrackCard` (square cover, mouse-only 3D tilt ±12° with a glare that follows the pointer, press-in on touch, off with reduced motion; same `{track,onPlay}` API as the `recommendations` branch card plus an optional `badge`), `LocalCover`, `HomeShelfSeeAll`, `homeShelf.ts` (`SHELF_ROW` snap row). MiniPlayer is a glass pill with a glowing progress line and a Chalk play button. `SectionHeader` h2 is now Unbounded (also changes Search and Library headers). New CSS var `--card-glare`. Checks: tsc 0, lint 0, tests 40 files / 414 green (new `homeV2.test.tsx`: tile + progress 25 + YT chip, section order, Quick imports first with no track, liked card queues the liked list, Your files order/chips/no img, hidden when empty), build OK, protected diff empty, all touched components < 100 lines, App 78. Bundle: main 517 kB / 165 kB gzip (+2.5 kB). CDP check (`scratch/v2_home_check.mjs`, seeds 3 vault rows in IndexedDB): mobile 390x844 and desktop 1366x800 headings in order, Your files chips MP3/FLAC/M4A, resume tile progress 51 (2:14 of 4:23), no sideways overflow, desktop hover tilt read back as `rotateX(6deg) rotateY(7.2deg)`, 0 console errors. Fixed on the way: drawn covers all got the same hue (ids one character apart), "Quick imports" heading broke over two lines on the phone. Shots: `tmp/redesign-v2/home-v2/` (before: `tmp/redesign-v2/stage-foundation/*_home.png`). Merge note: the `recommendations` branch also edits HomeGreeting, HomeView, PlayAgainRow and adds its own HomeTrackCard, so that merge needs a hand merge (keep this card, add its `For you` / mood / mix rows with `SHELF_ROW`). UNVERIFIED: tilt and shelf scroll feel on the real phone, drawn cover colours on the phone screen.
- 2026-12-01: **Search done** (WIP commit). Big Unbounded h1 "Search" + खोज line (`lang="hi"`). The field is a tall glass bar (64 px phone / 72 px desktop) that lights up in `--aura-1` on focus, with a Chalk search button; the suggestions dropdown is strong glass. `FilterChips` (shared with Library) is now pills on one glass track with a Chalk highlight that slides to the picked pill (framer `layoutId`, jumps with reduced motion, scrolls sideways on small screens). Recent searches are glass pills that shrink away when removed (hidden from screen readers and not tappable while they leave). New `VirtualRows`: YouTube results and saved files mount only the rows near the screen, driven by the page scroller (`main`); the old window scroll listener and `scrollIntoView` are gone, the playing row is still followed unless you scrolled in the last 4 s. `Track` rows (shared with Library) are glass cards with an aura border when playing; local files without artwork get the drawn `LocalCover` (small: letter top left so the format badge doesn't cover it). Empty/no-match boxes are glass, "Add files in Library" is a Chalk button. Checks: tsc 0, lint 0, tests 41 files / 418 green (new `searchV2.test.tsx`: virtual window inside `main` with full height kept, plain list without a scroller, one sliding highlight, h1 + खोज + `enterkeyhint`), build OK, protected diff empty, touched components 19-144 lines (SearchView 144). Bundle: main 517 kB / 164 kB gzip (same as Home), SearchView chunk 66 kB / 21 kB gzip (now carries `@tanstack/react-virtual`, already installed). CDP check (`scratch/v2_search_check.mjs`, seeds 3 vault rows, live search "arijit singh"): mobile 390x844 and desktop 1366x800, highlight left edge slides 21→74 px (mobile) / 277→330 px (desktop) over ~15 frames, YouTube then Local pressed, Local shows the 3 files, removed pill is `aria-hidden` while it leaves, 20 results via piped with 9 rows mounted in a 1592 px list, bottom rows reached by scrolling, 0 console errors. Shots: `tmp/redesign-v2/search-v2/` (before: `tmp/redesign-v2/stage-foundation/*_search.png`). Note: the `Track` and `FilterChips` restyle also shows in Library until Library v2. UNVERIFIED: virtual list scroll feel and the playing-row follow on the real phone, pill slide smoothness on the phone, "Load more" after a long scroll on the phone.
- 2026-12-01: **Library done** (WIP commit). Header: big Unbounded h1 "Library" + लाइब्रेरी, Chalk "New playlist" button, and a line of real numbers that count up (`CountUp`, framer `animate`, 1.2 s; jumps with reduced motion; screen readers get one sr-only sentence such as "3 files, 36.0 MB on this device, 4 liked songs"). **Playlists** are a curved wall (`PlaylistGallery`, CSS 3D DOM, no second canvas): top 8 + New playlist + "All N", snap-scroll, each card turned by its distance from the centre (rotateY up to ±38°, sinks and fades at the sides, concave like a screen around you), desktop arrow buttons, styles cleared with reduced motion. **Liked songs** and **Local files** are two swipeable piles (`SwipeStack` in `LibraryStacks`): top 5 each, only the top card is reachable (others `inert`), throw it sideways (> 80 px or > 600 px/s) or use ←/→ to send it to the back, tap plays it with the whole list as the queue; local cards show the real format chip and the drawn cover (letter top right). **History** is grouped Today / Yesterday / Earlier with Hindi day names and is virtualised (`VirtualRows` got `sizeOf`: 52 px heading, 66 px `CompactTrackRow`). Liked tab, Local tab (drop zone, storage meter, `LocalFileRow` with the drawn cover) and Playlists are glass now; the Liked and Local lists are virtualised too. Deleted: `LibraryTiles`, `LocalFilesPreview`. Fix that also touches Search: `Track` rows are really 74 px high, not 72, so the `VirtualRows` default is 74 (the 20-result Search list is now 1632 px). Checks: tsc 0, lint 0, tests 42 files / 423 green (new `libraryV2.test.tsx`: pile keys + tap, empty pile, wall 8 + New + "All 10", 200-play history mounts < 30 rows with the full height kept, CountUp lands on 84.2; `libraryRedesign.test.tsx` and `App.test.tsx` updated for the new header and piles), build OK, protected diff empty, touched components 27-138 lines. Bundle: main 517 kB / 164 kB gzip (same as Search), LibraryView chunk 30.9 kB / 9.3 kB gzip. CDP check (`scratch/v2_library_check.mjs`, seeds 10 playlists, 126 plays over ~3 days, 3 vault rows): mobile 390x844 and desktop 1366x800, header counts 0 → 3 files / 36.0 MB / 4 liked in ~13 steps, wall centre card rotateY 0 with neighbours ±21.7° (mobile) / ±12.9° (desktop), scrolling the wall snaps the next card to the centre, a 190 px drag on the top Liked card sends it back (Shape of You → Faded) without starting playback, ArrowRight → See You Again, Local pile top Tum Hi Ho (MP3), History tab 126 plays with 10-16 rows mounted in a 9496 px list, Local tab 3 rows, Liked tab 4 rows, no sideways overflow, 0 console errors. Fixed on the way: the drawn letter on a local pile card sat under the title. Shots: `tmp/redesign-v2/library-v2/` (before: `tmp/redesign-v2/stage-foundation/*_library.png`). UNVERIFIED: pile throw feel and vertical page scroll over the piles on the real phone, wall snap and bend smoothness on the phone, count-up on a slow phone, virtual history scroll on the phone.
- 2026-12-01: **Review fixes** (WIP commit). An independent reviewer read the whole v2 diff (main..redesign) and found 12 points; 11 are fixed: (1) the Library pile keeps keyboard focus on the new top card after ←/→ (the old top turns `inert`, so focus used to drop to the page); (2) Enter/Space on a pile card always plays, even right after a drag (`detail === 0` clicks skip the drag guard); (3) `VirtualRows` draws nothing until it has looked up `main`, so a long list never mounts in full on the first frame; (4) virtual row heights scale with the browser text size (rows are in rem, the px heights are for 16 px); (5) the header count restarts when the size unit changes (MB → GB) instead of tweening 900 → 1.2; (6) the playlist wall bends again when the playlists change, not only their count; (7) the stage follows reduced motion live (framer `useReducedMotion`), so switching it on stops the canvas without a reload; (8) removing a recent search moves focus to the next pill's remove button (or the one before); (9) Liked list keys are the song id only, so un-liking one song no longer remounts every row below it; (10) ←/→ song skip leaves sliders (seek bar), text fields, `select`, contenteditable, Alt/Ctrl/Meta/Shift+arrow and keys already handled (the piles) alone; (11) a cover texture that finishes loading after the stage stopped is freed. Not fixed, follow-up: `pulse()` in `src/motion/director.ts` is unused. Checks: tsc 0, lint 0, tests 42 files / 425 green (2 new in `libraryV2.test.tsx`: pile focus after ArrowRight, arrow skip ignores slider / Alt / handled keys), build OK, protected diff empty, all touched files LF and < 150 lines (SwipeStack 123, VirtualRows 104, PlaylistGallery 104, LikedSongsTab 101). Bundle: main 516.6 kB / 164.8 kB gzip, LibraryView 31.2 / 9.5 kB, SearchView 25.2 / 8.6 kB. CDP reruns (SwiftShader, mobile 390x844 + desktop 1366x800): Library same as before (count-up to 3 files / 36.0 MB / 4 liked, wall ±21.7° / ±12.9°, pile drag Shape of You → Faded without playing, ArrowRight → See You Again, history 126 plays in a 9496 px list, Local 3, Liked 4), Search 20 results with 9 rows mounted in a 1632 px list, 0 console errors everywhere. UNVERIFIED: row scaling with a large browser text size (not tried in a browser), pile focus and screen-reader reading on the real phone.
- 2026-12-01: **Pass 2 started** (from `NEXT_STEPS.md` §2; user: "itne start kar jab tak limit na khtm ho jaye"). **Playlist page v2 + search pull** (WIP commit). Playlist page: glass back pill, hero with the song-collage cover (`PlaylistCover` from `PlaylistCard`, now exported; 2x2 at 4+ songs) glowing in `--aura-1`, big Unbounded name that gets smaller with length (2 lines max) with a always-visible rename pencil, प्लेलिस्ट line (`lang="hi"`), "N songs, M min", Chalk Play with aura glow, glass Shuffle / Add all to queue / Delete; rows are glass cards like Search with the playing song marked by the aura border and an aura number; empty playlist gets a glass box with a Chalk "Search songs" button; delete dialog uses `--color-danger`; row badges use `--color-danger` / `--warning` instead of Tailwind rose/amber. `pulse()` is now used: each key in the search field pulls the stage's light specks toward the field (the shader had `uPull` already). Checks: tsc 0, lint 0, tests 43 files / 430 green (new `playlistV2.test.tsx`: heading + Hindi + count, Play queues all, playing row marked, empty state, search key calls `pulse` and an empty field does not), build OK, protected diff empty, files 16-149 lines (PlaylistTrackRow 149). Bundle: main 516.9 kB / 164.2 kB gzip, PlaylistView 11.6 / 3.8 kB. CDP check (`scratch/v2_playlist_check.mjs`, seeds a 4-song playlist and an empty one): mobile 390x844 and desktop 1366x800, Unbounded name in 2 lines for a 26-letter name, collage 4 tiles, Play → first row marked, 3-song playlist (single cover), empty page with Search songs, no sideways overflow, 0 console errors. Shots: `tmp/redesign-v2/playlist-v2/`. UNVERIFIED: the search pull on a real GPU (unit-tested call only), drag reorder feel on the phone.
- 2026-12-01: **Settings v2** (WIP commit). Big Unbounded "Settings" h1 + सेटिंग्स line (`lang="hi"`), every section is a glass panel (`rounded-[28px] glass`) with an Unbounded h2 (Library Backup's h3 is an h2 now, like the others), inner rows on `--bg-glass`, switches turn `--aura-1` with a glow and a Chalk knob (no `bg-white`), primary buttons are Chalk pills with an aura glow, tier cards are `aria-pressed` with an aura border and dot; tier texts now say what the v2 tiers do (Low: still aura, no 3D stage; Medium: 3D stage, lighter; High: full 3D stage, antialiased); About line rewritten in plain words. BackgroundPlaybackNote uses `--warning` instead of Tailwind amber. Done with class swaps only, no logic touched. Checks: tsc 0, lint 0, tests 43 files / 430 green, build OK, protected diff empty, files 34-134 lines. Bundle: main 516.9 kB / 164.2 kB gzip, SettingsView 25.7 / 6.2 kB. CDP check (`scratch/v2_settings_check.mjs`): mobile 390x844 and desktop 1366x800, h1 and h2 in Unbounded, 8 glass sections, 9 h2, tier `aria-pressed` follows the tier (Medium on mobile, High on desktop), Smart previous switch flips false → true with the track colour equal to `--aura-1`, no sideways overflow, 0 console errors. Shots: `tmp/redesign-v2/settings-v2/`. UNVERIFIED: the Devices sync section (hidden in this preview build, no Supabase env), switch contrast on a very light aura.
- 2026-12-01: **Desktop sidebar, right panel (dock) and Queue v2** (WIP commit). Sidebar: glass column (`--bg-glass` + blur), Chalk round logo with aura glow, Unbounded "Auralith", nav and playlist rows are pills, the active one is `--color-primary-tint` with an aura ring and an aura icon, "Playlists" is an Unbounded heading (no all-caps label) with a glass + button. Dock: glass column, Unbounded status with an aura dot, round glass buttons (open full video, fullscreen, Audio/Video), video box glows in `--aura-1` (box size untouched, so the video follow is the same), Up next / Lyrics is a glass track with a Chalk pill on the picked one (`aria-pressed` added), playback chip uses `--success` / `--warning` / `--aura-3` vars instead of Tailwind emerald/amber/purple, embed-blocked text on `--color-danger`. Queue: Unbounded "Queue", chips on the aura tint, Clear is a glass pill, Up next / History is a glass pill track, the playing song is the aura row used on the Playlist page, "Next" and "Played before" are sentence-case Unbounded labels, rows are glass on hover with a small Chalk play button, "Needs internet" on `--warning`, remove hover on `--color-danger`. Class swaps only, no logic touched. `phase3c.test.tsx` sidebar test now checks the new active class (`bg-[var(--color-primary-tint)]`). Checks: tsc 0, lint 0, tests 43 files / 430 green, build OK, protected diff empty, files 62-146 lines (QueueTrackItem 146, Queue 143). Bundle: main 517.5 kB. CDP check (`scratch/v2_dock_check.mjs`): desktop 1366x800 sidebar brand in Unbounded, active nav Library, dock tabs `Up next:true` → Lyrics `true` after a click, Play from Library → Faded is the aura "NOW PLAYING" row with 2 next rows, chip "Official video", Queue heading Unbounded; mobile 390x844 unchanged (no sidebar/dock on the phone layout); no sideways overflow, 0 console errors. Shots: `tmp/redesign-v2/dock-v2/`. UNVERIFIED: the queue on the mobile sheet (same component, not shot), dock video follow while the glow shadow is on (box size same, not re-measured).
- 2026-12-01: **Lyrics v2 look** (WIP commit). Full-screen lyrics (Now Playing sheet / focus view, `variant="spotify"`): lines in Unbounded, Chalk via `--text-primary` instead of fixed white, the sung line glows in `--aura-1` (text-shadow), others at 40 %, long lines wrap (`break-words`); word fill unchanged. Dock lyrics: the sung line sits on the aura tint with an aura ring (like the playing row), other lines 13 px with a glass hover. Headers: Unbounded "Lyrics" / song title (the all-caps "LYRICS" label is now "Lyrics"), round glass icon buttons, Original / Roman is a glass pill track with a Chalk pick. Sync bar is a glass card with pill buttons. Banners: mismatch on `--color-danger`, approximate and video-version notice on `--warning`, captions on `--aura-2`, their buttons are solid pills with `--on-accent` text; auto-roman / approx chips on `--success` / `--warning`. Empty and plain states: glass icon with aura glow, Chalk "try again" pills. No Tailwind white/amber/rose/blue/emerald left in the lyrics files; logic untouched. Checks: tsc 0, lint 0, tests 44 files / 433 green (new `lyricsV2.test.tsx`: dock sung line has the aura tint + ring, full-screen line uses the display face and no white, tap and Enter seek), build OK, protected diff empty, files 45-145 lines. Bundle: main 517.5 kB / 165 kB gzip. CDP: desktop dock Lyrics tab (`scratch/v2_dock_check.mjs ... lyrics-v2 desktop`) shows the warning notice with a solid pill, glass sync bar, 0 errors; phone sheet (`scratch/v2_lyrics_check.mjs`, touch tap on the mini player, Lyrics tab, wait 22 s): 92 lines, sung line "Oh I, oh I, oh I, oh I" in Unbounded, colour rgb(241,239,234) (Chalk), word fill mid-line, no sideways overflow, 0 console errors. Shots: `tmp/redesign-v2/lyrics-v2/`. UNVERIFIED: Devanagari lyrics in the display face on the phone (Unbounded has no Devanagari, the browser falls back), glow strength on a very light aura.
- 2026-12-01: **Theme tokens everywhere** (WIP commit). The last Tailwind palette colours in `src/components` are gone (21 files: lyrics focus view, playback error banner, offline banner, no-official-video chip, Spotify import page, Quick Play, placeholders, skeleton, toast, dropdown, modal, volume, player bar, video poster, swipe card, vinyl visual, Add to playlist). Errors use `--color-danger` (solid pills with `--on-accent` text), offline / approx on `--warning`, success on `--success`, hovers on `--bg-glass-strong`, white text on `--text-primary`; the focus view has glass pills, an Unbounded song title and a Chalk play button with an aura glow; the Spotify import header is a glass panel with an Unbounded title. Black scrims behind sheets and modals (`bg-black/NN`) stay. New guard `themeTokens.test.ts`: fails if any component uses a Tailwind palette colour or a hex colour inside a `className`. Checks: tsc 0, lint 0, tests 45 files / 436 green, build OK, protected diff empty, files 18-145 lines. Bundle: main 518.0 kB / 165.0 kB gzip. CDP (`scratch/v2_focus_check.mjs`, desktop 1366x800, Now Playing → Lyrics → Expand focus mode): focus view on, 92 lines in the display face, sung line "Oh I, oh I, oh I, oh I", play button background rgb(241,239,234) (Chalk), no sideways overflow, 0 console errors. Shots: `tmp/redesign-v2/tokens-v2/`. UNVERIFIED: offline and playback-error banners (not triggered in the browser run), Spotify import page (needs a Spotify link, not opened).
- 2026-12-01: **GSAP out of the main bundle** (WIP commit). New `src/motion/stageMotion.ts`: a lazy front with the same calls as `director.ts` (setAura, setPlaying, setMood, flipMonolith, primeFlip, setMonolith, dragMonolith, pulse, plus `preloadMotion`). The first call fetches the director (and GSAP with it); later calls run in the same tick; calls made while it loads run in order. What the UI needs at once is done in the front: aura CSS variables and `stage.playing`. `useStageSync`, `MonolithCard` and `SearchInputBar` import the front; `director.ts` is unchanged (its tests still drive GSAP directly). Bundle: main 518.0 → 445.6 kB (gzip 165.0 → 136.1 kB); GSAP sits in a 70.9 kB chunk + director 1.8 kB, not modulepreloaded, main has no static import of it. Checks: tsc 0, lint 0, tests 46 files / 439 green (new `stageMotion.test.ts`: CSS vars and playing flag set before the director loads, calls handed over in order, same-tick after load; `playlistV2.test.tsx` mocks the front now), build OK, protected diff empty. CDP (`scratch/v2_np_check.mjs ... lazy-gsap mobile,desktop`): mobile slot live 257x314, swipe → Despacito with the slab mid-turn in the shot, desktop ArrowRight → Despacito, 0 console errors. Shots: `tmp/redesign-v2/lazy-gsap/`. UNVERIFIED: first aura fade on a slow phone network (the colour vars change at once; the stage tween waits for the 71 kB chunk).
- 2026-12-01: **Lighter stage for weak phones** (WIP commit). New `src/stage/frameBudget.ts`: `isLiteDevice()` (browser says 4 GB RAM or less) makes a `medium` stage start lighter (240 specks instead of 360, pixel ratio 1 instead of 1.25; the 3D stage still runs, `low` tier rule unchanged). `createFrameBudget()` watches the gaps between drawn frames: when the median gap over 60 frames is above 45 ms (the phone can't hold ~22 fps), the pixel ratio drops 0.25, down to 0.75; sleeping or hidden gaps (> 250 ms) are ignored. `stageRenderer.ts` uses both (171 lines; it is a module, not a component). Checks: tsc 0, lint 0, tests 47 files / 443 green (new `frameBudget.test.ts`: steady at 30 fps, steps 1.25 → 1 → 0.75 and stops, sleep gaps ignored, lite at 4 GB and not when unknown), build OK, protected diff empty. UNVERIFIED: real phone frame rate and heat with the budget, no CDP run for this step (quota running out).
- 2026-12-01: **Handoff**: `HANDOFF_PROMPT.md` has the prompt for the next agent (files to read, where to start, rules).
