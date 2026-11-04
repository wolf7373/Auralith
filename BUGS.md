# BUGS.md — Issue Tracker & Regression Log

Har bug milte hi turant yahan log karo. Ek bug = ek entry.

### Severity Levels
- **P0 — Blocker:** Data loss, security vulnerability, app completely unusable → Kaam turant roko aur fix karo.
- **P1 — Critical:** Core feature broken (playback, search, sync fail) → Current phase gate blocked hai.
- **P2 — Major:** Important feature defective → Phase approval se pehle fix hona zaroori hai.
- **P3 — Minor:** Cosmetic/UI alignment ya non-blocking issue → Note karo aur schedule ke hisaab se fix karo.

### Status Values
`OPEN` | `FIXING` | `FIXED` (needs re-test) | `VERIFIED`

---

## Bug Template (Copy this for new bugs)

```markdown
### BUG-XXX — [Short descriptive title]
- **Phase / Module:** [e.g. Phase 2 / YouTubeAdapter]
- **Severity:** [P0 / P1 / P2 / P3]
- **Status:** OPEN
- **Kya Hua (Summary):**
  [Brief summary of what went wrong]
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. [Step 1]
  2. [Step 2]
  3. [Step 3]
- **Expected:**
  [What should happen]
- **Actual:**
  [What actually happened]
- **Evidence / Output:**
  [Terminal error text, browser console log, or error details]
- **Root Cause (After investigation):**
  [Identified technical reason]
- **Fix:**
  [Code change summary]
- **Test Added:**
  [Unit/integration test name or reproduction script]
- **Verified On:**
  [Date, device, browser, verified by command output]
```

---

## Open Bugs

### BUG-006 — Bottom player bar center outline dabba (~40x8px)
- **Phase / Module:** Phase 3c / PlayerBar / Seekbar
- **Severity:** P3
- **Status:** OPEN
- **Kya Hua (Summary):**
  Bottom player bar ke seekbar ke beech ek chhota outline dabba (~40x8px) hamesha dikhta hai (idle state mein bhi). Playback ya functionality par koi asar nahi hai.
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. App ko dev server par open karein (`npm run dev`).
  2. Idle state mein viewport ke bottom-center seekbar area ko inspect karein.
- **Expected:**
  Seekbar area clean dikhna chahiye bina kisi unwanted outline dabbe ke.
- **Actual:**
  ~40x8px ka ek rounded outline dabba dikhta hai.
- **Root Cause (After investigation):**
  Root cause abhi pata nahi.
- **Fix:**
  Pending investigation.
- **Test Added:**
  Visual audit item.
- **Verified On:**
  Pending.

---

### BUG-009 — Main JS bundle size exceeds recommended chunk target (281 kB gzip / 886 kB raw)
- **Phase / Module:** Phase 4 / Build & Performance
- **Severity:** P3
- **Status:** OPEN (Phase 10 mein hal)
- **Kya Hua (Summary):**
  Production build mein `dist/assets/main-*.js` chunk size 886 kB raw (281 kB gzip) ho chuka hai.
- **Expected:**
  Main initial chunk size < 200 kB gzip hona chahiye.
- **Actual:**
  Vite warning: "Some chunks are larger than 500 kB after minification".
- **Fix:**
  Phase 10 mein views (SearchView, LibraryView, SettingsView, Visualizer) ko React dynamic `import()` se code-split aur lazy-load karna hai.
- **Verified On:**
  Pending Phase 10.

---

### BUG-010 — Search single public instance (pipedapi.ducks.party) par dependent hai
- **Phase / Module:** Phase 4 / searchService
- **Severity:** P2
- **Status:** OPEN (Phase 10 mein hal)
- **Kya Hua (Summary):**
  Public instances fallback chain mein se 8 mein se 7 public instances latency/CORS ki wajah se fail hote hain, jisse dev server proxy mein search `pipedapi.ducks.party` par dependent rehta hai.
- **Expected:**
  Multi-region reliable redundancy honi chahiye bina kisi single point of failure ke.
- **Actual:**
  Production ke liye serverless proxy (Edge functions / Cloudflare Workers) aur dynamic healthy instance list ki jaanch zaroori hai.
- **Fix:**
  Phase 10 deployment audit mein self-hosted / serverless proxy solution deploy karna hai.
- **Verified On:**
  Pending Phase 10.

---

### BUG-011 — playerStore currentTime frequent persist to localStorage (har ~250ms)
- **Phase / Module:** Phase 4 / playerStore
- **Severity:** P3
- **Status:** OPEN (Phase 5 mein hal)
- **Kya Hua (Summary):**
  `playerStore` playback time update har ~250ms par poore state ko `localStorage` mein write karta hai, jo excessive I/O overhead create karta hai.
- **Expected:**
  Current time throttled interval par (e.g. har ~5s par) ya `beforeunload` / `pagehide` event par persist hona chahiye.
- **Fix:**
  Phase 5 mein throttled time persistence lagana hai.
- **Verified On:**
  Pending Phase 5.

---

### BUG-013 — Resolver duration gate relaxed to -25%/+35%; potential audio-only upload on artist channel
- **Phase / Module:** Phase 4 / videoResolver
- **Severity:** P3
- **Status:** OPEN (Phase 5 mein hal)
- **Kya Hua (Summary):**
  Bollywood music videos ke intro/outro trim ko allow karne ke liye Duration Gate [-25%, +35%] kiya gaya. "Channa Mereya" search par Arijit Singh ke official artist channel ka upload Tier A (score 33) select hua jo shayad video ki jagah audio/still poster ho sakta hai.
- **Expected:**
  Sirf visual music video chale.
- **Fix:**
  Phase 5 mein manual verify karke visual checks ya channel heuristics strengthen karna hai.
- **Verified On:**
  Pending Phase 5.

---

### BUG-014 — "Ghar Aaja" aur "Agar Tum Saath Ho" ke liye official video match nahi mila (audio fallback)
- **Phase / Module:** Phase 4 / videoResolver
- **Severity:** P3
- **Status:** OPEN (Phase 5 mein hal)
- **Kya Hua (Summary):**
  Strict version guard aur artist trust gates ki wajah se "Ghar Aaja" aur "Agar Tum Saath Ho" ke liye public candidate pool mein koi authentic Tier A/B video qualify nahi hui, isliye audio fallback chalta hai.
- **Expected:**
  User ko manual video override provide karne ka direct UI rasta mile.
- **Fix:**
  Phase 5 mein Dock ke "Wrong video?" dropdown menu mein "Paste YouTube link" input option jodna hai.
- **Verified On:**
  Pending Phase 5.

---

### BUG-015 — SearchView.tsx (149 lines) aur Dock.tsx (148 lines) line-limit boundary par hain
- **Phase / Module:** Phase 4 / Components
- **Severity:** P3
- **Status:** OPEN (Phase 5 mein hal)
- **Kya Hua (Summary):**
  `SearchView.tsx` (149 lines) aur `Dock.tsx` (148 lines) 150-line engineering constraint ke bohot close hain. Future features add karne se limit exceed ho sakti hai.
- **Expected:**
  Components cleanly modularized < 120 lines hone chahiye.
- **Fix:**
  Phase 5 ke shuru mein `SearchView` aur `Dock` ke sub-sections ko child components mein split karna hai.
- **Verified On:**
  Pending Phase 5.

---

## Fixed and Verified (Awaiting User Re-test)

### BUG-008 — Queued unplayed tracks show fallback title "YouTube video" due to browser CORS on oEmbed
- **Phase / Module:** Phase 3c / Phase 4 / youtubeOEmbed & searchService
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  Queue mein pade (abhi chale nahi) gaano ka title "YouTube video" aur artist "YouTube" dikhta tha kyunki direct browser calls CORS block karti thi.
- **Fix:**
  Phase 4 search service aur video resolver candidate pipeline se genuine track title aur artist metadata direct populates hota hai bina CORS block ke.
- **Test Added:**
  `src/test/phase4.test.tsx` (Search UI & Auto-advance playback test verifying track title/artist integrity).
- **Verified On:**
  2026-11-04 (Headless Chrome verified).

---

### BUG-012 — Provider search parse returned upload date string as channel/author
- **Phase / Module:** Phase 4 / pipedProvider & invidiousProvider
- **Severity:** P2
- **Status:** FIXED
- **Kya Hua (Summary):**
  Piped provider search parse mein uploaderName ki jagah date string (e.g. "28 Oct 2025") author mein populate ho jati thi, jisse Trust Gate fail ho jata tha.
- **Fix:**
  `isDateString()` filter jodha gaya jo upload dates ko detect karke strip karta hai, aur `enrichCandidateChannel()` background call se authentic channel label fetch karta hai.
- **Test Added:**
  `src/test/phase4.test.tsx` (Test: provider parse: author kabhi upload date nahi hota).
- **Verified On:**
  2026-11-04 (Vitest & Headless Chrome verified).

### BUG-001 — Playback Adapters not registered on App Entry
- **Phase / Module:** Phase 2 / Phase 3 / PlaybackAdapterManager
- **Severity:** P1
- **Status:** FIXED
- **Kya Hua (Summary):**
  App chalne par YouTube ya Local gaana kahin play nahi hota tha (`adapterRegistry.get(...)` returned null). Harness aur test suite mein chalta tha kyunki wahan adapters index import tha, par `main.tsx` aur `playerStore.ts` mein missing tha.
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. App ko dev ya production mode mein open karein (`npm run dev`).
  2. Home view par kisi bhi featured YouTube track ya quick play button par click karein.
  3. Audio start nahi hota, silent fail hota hai.
- **Expected:**
  Gaana play hona chahiye aur player status 'playing' ho jana chahiye.
- **Actual:**
  Silent return ho jata tha, playback audio start nahi hoti thi.
- **Evidence / Output:**
  `adapterRegistry.get(track.sourceType)` returned `null` inside `PlaybackAdapterManager.playTrack()`.
- **Root Cause (After investigation):**
  `src/adapters/index.ts` had the registration code (`adapterRegistry.register(...)`), but `src/main.tsx` never imported `'./adapters'`, and `playerStore.ts` imported directly from `'../adapters/PlaybackAdapterManager'`.
- **Fix:**
  - `src/stores/playerStore.ts` now imports `playbackManager` from `'../adapters'`.
  - `src/main.tsx` explicitly imports `'./adapters'`.
- **Test Added:**
  `src/adapters/__tests__/playback.test.ts` (BUG-001 regression tests for adapter registration on entry path and error state if unregistered).
- **Verified On:**
  Pending user verification.

---

### BUG-002 — YouTube IFrame API Lazy Load Causes User-Gesture Expiration
- **Phase / Module:** Phase 2 / Phase 3 / YouTubeAdapter
- **Severity:** P1
- **Status:** FIXED
- **Kya Hua (Summary):**
  Pehle gaane ke click par YouTube script network se load hoti thi, jisse browser ka user-interaction gesture window expire ho jata tha aur browser autoplay audio block kar deta tha.
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. Fresh tab mein app open karein.
  2. Pehle YouTube track par click karein.
  3. Network se `iframe_api` script fetch hone mein delay hota hai.
- **Expected:**
  User click par turant video buffer aur audio start hona chahiye.
- **Actual:**
  Browser console mein autoplay block warning aati thi ya video buffer hoke play nahi hoti thi.
- **Evidence / Output:**
  `NotAllowedError: play() failed because the user didn't interact with the document first.`
- **Root Cause (After investigation):**
  `<script src="https://www.youtube.com/iframe_api">` was only appended dynamically inside `ensurePlayer()` on the first user click.
- **Fix:**
  - Preloaded YouTube IFrame API in `<head>` of `index.html`.
  - Eagerly pre-instantiated YouTube player upon app startup in `YouTubeAdapter` constructor.
- **Test Added:**
  `src/adapters/__tests__/playback.test.ts`
- **Verified On:**
  Pending user verification.

---

### BUG-003 — Browser Autoplay Throttled Due to Offscreen 1px Container
- **Phase / Module:** Phase 3 / useRepositionVideo / YouTubeAdapter
- **Severity:** P1
- **Status:** FIXED
- **Kya Hua (Summary):**
  Video-off mode mein `#yt-player-container` ko `top: -9999px; left: -9999px; width: 1px; height: 1px; opacity: 0;` set karne par browser audio stream ko throttle/mute kar deta tha.
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. Default audio mode (video mode off) mein gaana chalao.
  2. Background ya offscreen position par container 1px hone se browser audio stop kar deta hai.
- **Expected:**
  Audio background / audio-mode mein continuous chalti rahe.
- **Actual:**
  Browser autoplay engine invisible ad-frame policy trigger karke audio block kar deta tha.
- **Evidence / Output:**
  MEI (Media Engagement Index) heuristic blocks audio on 1x1 zero-opacity iframes outside viewport.
- **Root Cause (After investigation):**
  `useRepositionVideo.ts` placed container at -9999px with 1px dimensions and 0 opacity.
- **Fix:**
  Workaround: Set container to `bottom: 0px, right: 0px, width: 200px, height: 112px, opacity: 0.001, z-index: -1` behind the opaque app background inside viewport. Added `#yt-player-container iframe { width: 100% !important; height: 100% !important; }`.
- **Test Added:**
  `src/adapters/__tests__/playback.test.ts`
- **Verified On:**
  Pending user verification.

---

### BUG-004 — Sidebar Playlist Items Missing Click Handlers
- **Phase / Module:** Phase 3 / Sidebar
- **Severity:** P2
- **Status:** FIXED
- **Kya Hua (Summary):**
  Sidebar ke playlist buttons par click karne par kuch nahi hota tha (dead clicks).
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. Sidebar open karein desktop par.
  2. Playlists section ke kisi bhi item ya '+' button par click karein.
- **Expected:**
  Interactive feedback ya library view navigate hona chahiye.
- **Actual:**
  Koi response nahi, buttons unhandled the.
- **Evidence / Output:**
  `Sidebar.tsx` buttons had no `onClick` attribute.
- **Root Cause (After investigation):**
  Static mockup buttons in `Sidebar.tsx` lacked routing and store interactions.
- **Fix:**
  Removed hardcoded mock playlists, wired empty state "No playlists yet", disabled `+` button for Phase 6.
- **Test Added:**
  `src/test/motion.test.tsx` / `src/App.test.tsx`
- **Verified On:**
  Pending user verification.

---

### BUG-005 — playTrack Errors Silently Swallowed by Empty .catch()
- **Phase / Module:** Phase 3 / HomeView
- **Severity:** P2
- **Status:** FIXED
- **Kya Hua (Summary):**
  `HomeView.tsx` mein `playTrack(track).catch(() => {})` use hone se agar adapter fail hota tha ya restricted video ID hoti thi, user ko screen par koi error ya feedback nahi milta tha.
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. Quick Play input mein invalid ID ya restricted video ID enter karein.
  2. Play press karein.
- **Expected:**
  User ko screen par error message dikhe.
- **Actual:**
  Koi message nahi, button click ke baad silence.
- **Evidence / Output:**
  Console showed silent catch block.
- **Root Cause (After investigation):**
  Empty `.catch(() => {})` swallowed async errors instead of setting error state.
- **Fix:**
  Connected `activeError = inputError || playerError` and set `setInputError(err.message)` on catch.
- **Test Added:**
  `src/adapters/__tests__/playback.test.ts` (test for playerStore error state).
- **Verified On:**
  Pending user verification.

---

### BUG-007 — addToQueue set currentIndex to 0 hiding first track from Up next
- **Phase / Module:** Phase 3c / queueStore / Queue
- **Severity:** P2
- **Status:** FIXED
- **Kya Hua (Summary):**
  Home ke Sample Track cards ya Quick Play ke "+ Queue" dabane par dock ka "Up next (N)" count 0 hi rehta tha aur queue khali dikhti thi ("No upcoming tracks in queue").
- **Kaise Repeat Kare (Steps to Reproduce):**
  1. Empty queue state mein kisi sample track ke "+ Queue" button par click karein.
  2. Dock ke "Up next" tab mein dekhein.
- **Expected:**
  Queue tab par "Up next (1)" dikhna chahiye aur added track list mein dikhna chahiye.
- **Actual:**
  "Up next (0)" dikhta tha aur track invisible rehta tha.
- **Evidence / Output:**
  `queueStore.getState().currentIndex` became 0 immediately upon adding track 1, causing `queue.slice(currentIndex + 1)` (`queue.slice(1)`) to evaluate to `[]`.
- **Root Cause (After investigation):**
  `addToQueue` contained `currentIndex: state.currentIndex === -1 ? 0 : state.currentIndex`. Setting `currentIndex` to 0 treated the first queued track as already current/played instead of upcoming.
- **Fix:**
  `addToQueue` ab `currentIndex` ko nahi chhedta, sirf `queue` array mein track append karta hai.
- **Test Added:**
  `src/test/phase3c.test.tsx` (Test 19: regression test for "+ Queue" updating count and Queue render, and `updateTrackMeta` preserving queue).
- **Verified On:**
  Pending user verification.

---

## Watch List: Known Regression Guards from Previous Audits
*(Inhe new bugs ki tarah count na karein, ye regression verification checklist hain)*

- **REG-01:** Song premature end / cutting off before true duration (Test in Phase 2)
- **REG-02:** Track advance triggered by estimated time/duration math (Test in Phase 2)
- **REG-03:** Phone A playlist not appearing on Phone B due to RLS/auth isolation (Test in Phase 7)
- **REG-04:** YouTube iframe unmounted on view transition, breaking mobile autoplay (Test in Phase 2 & 3)
- **REG-05:** YouTube and local audio playing concurrently causing echo (Test in Phase 2)
- **REG-06:** Crossfade misfiring on YouTube streams (Test in Phase 5)
- **REG-07:** Broken search experience when primary proxy instance fails (Test in Phase 4)
- **REG-08:** Search result click failing to trigger direct playback (Test in Phase 4)
- **REG-09:** Sidebar overflowing and hiding playlists on standard laptop screens (Test in Phase 3)
- **REG-10:** Visualizer claiming live FFT while playing YouTube streams (Test in Phase 8)
- **REG-11:** Monolithic App.tsx exceeding maintainable architectural limits (Test in Phase 1 & 3)
- **REG-12:** Claiming "tests pass / 100% working" without terminal command evidence (Phase Gate rule)

