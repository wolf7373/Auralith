# PHASES.md — Phase-Gated Execution Plan

## Strict Phase Protocol Rules
1. **Single Phase Focus:** Ek samay par sirf current phase ka kaam hoga. Agle ya pichhle phase ki files mat chhedo.
2. **No Unauthorized Installs:** Bina user ki explicit permission ke koi package install, repository create ya deployment nahi hoga.
3. **Phase-End Report:** Har phase complete hone par AI ye 4 baatein report karega:
   - Kya bana (Files created/updated)
   - Kya test kiya (Real command live output ke saath)
   - Kya fail hua (Bugs logged to BUGS.md)
   - Kya baaki hai / UNVERIFIED
4. **No False Claims:** Terminal command run kiye bina aur real output dikhaye bina "Done" ya "Tests pass" claim nahi hoga. Jo verify nahi kiya wo saaf **UNVERIFIED** mark hoga.
5. **Checklist Verification by User:** Har phase ke baad user khud browser/real device mein checklist ke boxes verify karke tick karega.
6. **Strict Gate:** Jab tak user explicitly **"approved"** na bole, agla phase shuru nahi hoga.

---

## Status Board

| Phase | Description | Status |
|---|---|---|
| **Phase 0** | Specification & Phase Gate Plan | APPROVED |
| **Phase 1** | Foundation & Project Setup | APPROVED |
| **Phase 1.5** | Background Playback Spike (Real Device Test) | APPROVED |
| **Phase 2** | Playback Engine & Adapter Architecture | APPROVED |
| **Phase 3** | Core UI Shell & Responsive Layout | APPROVED |
| **Phase 3b** | Motion & Polish Layer | APPROVED |
| **Phase 3c** | Apply Design | APPROVED |
| **Phase 4** | Search & Provider Fallback Chain | APPROVED |
| **Phase 5a** | Synced Lyrics & Cleanup | APPROVED |
| **Phase 5a.1** | Phase 5a Fixes & Performance Pass | APPROVED |
| **Phase 5b** | Playback Controls (Shuffle, Repeat, Smart Previous, Queue Reorder/Remove, Sleep Timer) | APPROVED |
| **Phase 6** | Library & Offline Vault (IndexedDB) | APPROVED |
| **Phase 6.5** | Now Playing redesign | APPROVED |
| **Phase 6.5.1** | Video dekho | APPROVED |
| **Phase 6b** | Crossfade (sirf local audio) | READY FOR REVIEW (phone steps sent) |
| **Phase 7** | Cross-Device Cloud Sync (Supabase RLS) | READY FOR REVIEW (phone pairing check pending) |
| **Phase 8** | 3D Visualizer Studio (Three.js) | APPROVED |
| **Phase 9** | Mobile PWA & Lifecycle Optimization | READY FOR REVIEW |
| **Phase 10** | End-to-End QA, Security & Release Readiness | IN PROGRESS (laptop part done) |
| **Post-v1** | Recommendations Module (I) & Advanced Autoplay | IN PROGRESS on branch `recommendations` (user pulled it forward 2026-12-01); phone test pending |

---

## Phase Checklists

### Phase 0 — Specification & Gates
- [ ] `SPEC.md`, `PHASES.md`, aur `BUGS.md` root mein create ho chuki hain; koi code ya extra files nahi hain.
- [ ] SPEC ke frozen decisions aur acceptance criteria user ne review kar liye hain.
- [ ] Open questions user ne answer kar diye hain.
- [ ] User ne Phase 0 approve kiya.

---

### Phase 1 — Foundation & Project Setup
*Scope:* Clean Vite + React 19 + TypeScript (strict) + Tailwind CSS + Zustand setup + Vitest test runner + ESLint. Minimal empty shell structure.
- [ ] `npm install` clean execute hota hai (no peer dependency clashes).
- [ ] `npm run dev` se local server start hota hai aur page browser mein khulta hai.
- [ ] `npm run build` bina error ke production bundle generate karta hai.
- [ ] `npx tsc --noEmit` runs with 0 errors (strict TypeScript check).
- [ ] `npm run lint` clean pass hota hai.
- [ ] `npm test` chala kar kam se kam 1 real smoke test pass hota hai (real output shown).
- [ ] `App.tsx` clean aur compact hai (< 80 lines).
- [ ] Folder structure `src/{components, stores, adapters, hooks, types, utils}` correctly organized hai.
- [ ] `.env.example` created hai; koi secret repo mein committed nahi hai.
- [ ] Exact package versions report mein list ki gayi hain.

---

### Phase 1.5 — Background Playback Spike (Real Device Verification)
*Scope:* ONE isolated, ultra-minimal test page jisme sirf ek YouTube iframe aur Play/Pause button ho. Iska maqsad mobile OS background playback limitations ko live real devices par test karna hai.
- [ ] Test page accessible hai (local network ya user-authorized staging link par).
- [ ] **Android Chrome Test:** YouTube audio start karke phone ki screen 5 minute lock karo → Kya audio chalta raha ya band hua?
- [ ] **Android Chrome App Switch:** YouTube chalate hue doosri app (e.g. WhatsApp) par 5 minute switch karo → Audio state check karo.
- [ ] **iPhone Safari Test:** Audio play karke screen lock karo → Check karo audio background mein chalti hai ya pause hoti hai.
- [ ] **iPhone PWA Add to Home Screen Test:** Home screen par add karke lock screen test karo.
- [ ] Spike findings report mein record karo (works / stops after N seconds / never).
- [ ] Results ke aadhar par `SPEC.md` ke Known Limits update karo.

---

### Phase 2 — Playback Engine & Adapter Architecture
*Scope:* `PlaybackAdapterManager`, `YouTubeAdapter` (singleton iframe), `LocalAudioAdapter` (HTML5/Web Audio), `playerStore` (Zustand), minimal test harness page.
- [ ] YouTube video ID play karne par audio/video 2-3 seconds mein bina second click ke start hota hai.
- [ ] Pause, Resume, Seek bar, Volume slider correctly sync hote hain.
- [ ] 10 different YouTube songs ko true end tak play kiya: ek bhi gaana prematurely cut nahi hua.
- [ ] 5 gaano mein aakhri 15 second pe seek karke ended event par agla track sahi start hota hai.
- [ ] Track strictly authoritative `ended` event par advance hota hai (code mein duration guessing ka 0 code path hai).
- [ ] YouTube se local audio file switch karne par purana audio turant stop hota hai; 0 echo/overlap.
- [ ] Restricted ya unavailable video aane par app freeze nahi hota, clean error handle hota hai.
- [ ] Mid-song internet disconnect karne par error gracefully handle hota hai, crash nahi hota.
- [ ] State machine ke unit tests `npm test` se cleanly pass hote hain (terminal output shown).
- [ ] Regression verified: REG-01, REG-02, REG-04, REG-05.

---

### Phase 3 — Core UI Shell & Responsive Layout
*Scope:* Desktop 3-column shell (Navigation, Main Content, Video/Lyrics Dock), bottom player bar, mobile bottom navigation bar, compact/expanded player, design system tokens.
- [ ] Laptop standard screen (1366x768 aur 1080p) par sidebar scrollable hai; koi playlist unreachable nahi hai.
- [ ] Phone viewport (375px/414px) par bottom nav cleanly render hota hai aur content dock ke peeche nahi chhupta.
- [ ] Player bar ke play/pause/seek/volume controls real engine ke saath perfectly sync hote hain.
- [ ] Right dock mein YouTube video dock hota hai; floating mini-player list rows ko block nahi karta.
- [ ] Har button aur interactive target minimum 44x44px touch target rule follow karta hai.
- [ ] Desktop aur mobile viewports ke visual screenshots verify kiye gaye.
- [ ] UI reference/ui/ ke screenshots se match kare (user compare karke approve karega).
- [ ] Animations ke baad Phase 2 ka playback checklist dobara chale.
- [ ] Regression verified: REG-09, REG-11.

---

### Phase 4 — Search & Provider Fallback Chain
*Scope:* Search input, multi-provider query pipeline (Piped / Invidious / optional API), Spotify URL metadata parser, query deduplication, direct play.
- [ ] Song ya artist search karne par deduplicated music results aate hain.
- [ ] Search result card par click karte hi gaana turant play hota hai (1-click immediate play).
- [ ] Direct YouTube video link aur playlist link paste karne par load hote hain; `/shorts/` link clean message ke saath reject hota hai.
- [ ] Spotify track link paste karne par track name/artist extract hokar matched YouTube stream play hoti hai; match na milne par clean error dikhta hai.
- [ ] Primary search proxy block/fail hone par fallback provider smoothly switch hota hai bina app crash hue.
- [ ] Invalid query ya broken URL par helpful error dikhta hai, loader infinite nahi ghoomta.
- [ ] Regression verified: REG-07, REG-08.

---

### Phase 5a — Synced Lyrics & Cleanup
*Scope:* SearchView & Dock modular splitting, throttled currentTime persistence, Paste YouTube link override, LRCLIB client & title cleaner, LRC parser & binary search active line index, lyricsStore with caching & generation tokens, shared LyricsView with auto-scroll & click-to-seek, sync offset adjustment, and contrast compliance.
- [ ] 3 alag-alag tracks ke liye synced lyrics screen par line-by-line highlight aur scroll hoti hain.
- [ ] Lyrics ki kisi bhi line par click karne par audio us exact timestamp par seek hota hai.
- [ ] Fast track skip (10 baar quickly) karne par current song ki hi lyrics render hoti hain, stale data overwrite nahi hota.
- [ ] Gaane ki lyrics na milne par "Lyrics unavailable" message dikhta hai, playback normal chalta hai.

---

### Phase 5b — Queue Controls & Playback Polish
*Scope:* Queue store, Shuffle/Repeat logic, Previous button behavior, Sleep timer (Local crossfade shifted to Phase 6 with local audio vault).
- [ ] Queue mein tracks add, delete, reorder aur drag-and-drop smooth hai.
- [ ] Shuffle mode ek complete cycle mein kisi track ko repeat nahi karta; Repeat off/all/one strictly follow hota hai.
- [ ] Previous button: > 3 seconds chal chuka ho to restart kare, warna previous song par jaye.
- [ ] Sleep timer set karne par time khatam hone par playback pause ho jata hai.
- [ ] Regression verified: REG-06.

---

### Phase 6 — Library & Offline Vault (IndexedDB)
*Scope:* Playlists store, Liked songs, Play history, IndexedDB local file vault, Storage quota manager, Local audio crossfade.
- [ ] Playlist create, rename, delete, aur tracks add/remove bina duplicate ke kaam karta hai.
- [ ] Liked songs add/remove hote hi instant UI update hoti hai.
- [ ] Browser hard refresh aur close/reopen karne par poori library intact rehti hai.
- [ ] Local audio file offline vault (IndexedDB) mein add hoti hai aur browser ka internet disconnect karke bhi normal play hoti hai.
- [ ] Crossfade transition local audio files par smoothly chalta hai aur YouTube streams par disabled rehta hai.
  - *Phase 6b (2026-11-30):* built. Laptop check pass (headless Chrome timeline). Phone **UNVERIFIED**. Details: `KNOWN_LIMITATIONS.md` §8. User-approved adapter changes: second `<audio>` element + `crossfadeTo` + near-end event in `LocalAudioAdapter`; near-end handler + crossfade start in `PlaybackAdapterManager`; optional `onNearEnd` / `crossfadeTo` in `types.ts`.
- [ ] Used storage aur estimated browser quota meter dikhta hai; quota full condition handled hai.
- [ ] Offline vault se track delete karne par storage instantly free hoti hai.

---

### Phase 6.5 — Now Playing redesign
*Scope:* Now Playing page + mobile drawer redesign, dock/now-playing video positioning, official video resolver (poora gaana pehle), lyrics (roman/script, video-version), swipe controls.
*Approved:* 2026-11-25 — user manual check pass (laptop Chrome + phone). Report: `docs/phase-reports/PHASE_6_5_REPORT.md`. Limitations: `KNOWN_LIMITATIONS.md`.
- [x] Now Playing page (desktop) aur drawer (mobile) naye design mein; swipe left = previous, right = next.
- [x] Video pehli play par hi dikhta hai; first frame tak poster (track art), kaala box nahi (dock + now-playing, reload se pehle/baad).
- [x] Mobile drawer khulte waqt video drawer ke saath slide karta hai; drawer scroll par video drawer ke bahar nahi dikhta.
- [x] Official video hi chalta hai; chhota film-cut / "- Topic" art track official nahi maana jata, poora gaana chalta hai + "Official video nahi mila" note.
- [x] Lyrics: official video ka title lyrics lookup/queue mein nahi jata; lambe video par "Video version" note + "Audio par chalao".
- [x] tsc, lint (0 warnings), tests (242), build green; desktop + mobile state-rule runs 0 FAIL.

---

### Phase 7 — Cross-Device Cloud Sync (Supabase RLS)
*Scope:* Supabase database schema, Row Level Security (RLS) policies, device pairing token handshake (8-character alphanumeric excluding 0/O/1/I, format XXXX-XXXX, 10-min expiry, rate-limited attempts limit, hashed token), conflict resolution.
*Evidence so far (2026-11-29, laptop only):* Supabase project "Auralith" (`koukkvfzevdoexjtmnyg`), migrations 0001–0003 applied. `supabase/tests/rls_check.sql` on the live project: 20/20 ok (wrong, expired and used codes rejected; 6th wrong try throttled; unpaired user sees 0 items; anon blocked). Live API script: 11/11. Two separate headless Chrome profiles on the Vercel build: pair by code → both show both playlists and the liked song, pill "Synced" (11/11). No `service_role`/secret key in `dist/`. Simultaneous edits and offline are covered by `src/test/phase7Sync.test.ts` against a fake backend only. **UNVERIFIED:** real phone + PC pairing (REG-03), simultaneous edits on the live backend. No login by user decision: `KNOWN_LIMITATIONS.md` §6.
- [ ] Supabase RLS policies SQL test script ke through independent run hokar verify hoti hain (sirf UI ke bharose nahi).
- [ ] Phone aur PC par 8-character code (XXXX-XXXX) enter karke pair kiya: dono par same playlists aur liked songs load hue.
- [ ] Expired code (10+ mins) aur wrong code reject hota hai; repeated wrong attempts temporarily throttle hote hain (attempts limit).
- [ ] Third unpaired browser session kisi doosre paired session ka data bilkul nahi dekh sakta.
- [ ] Dono devices par simultaneous changes hone par silent data loss nahi hota; reconnect hone par merge hota hai.
- [ ] UI par sync status indicator ("Synced", "Syncing", "Offline") clearly visible hai.
- [ ] Client bundle mein koi `service_role` key leak nahi hai.
- [ ] Regression verified: REG-03.

---

### Phase 8 — 3D Visualizer Studio (Three.js)
*Scope:* Three.js canvas container, 3 scenes (Vinyl Turntable, Particle Wave Grid, Cyber Tunnel), WebGL detection & 2D fallback, audio data routing.
- [ ] Teeno visualizers (Vinyl, Particle Wave, Cyber Tunnel) 60 FPS par smoothly render hote hain.
- [ ] UI par honest mode badge dikhta hai: Local audio par "Live FFT" aur YouTube streams par "Beat Simulation".
- [ ] Quality preset switch karne par particle count aur canvas resolution dynamically adjust hoti hai.
- [ ] Tab background mein switch karne par rendering pause hoti hai (CPU/GPU drops check kiya gaya).
- [ ] Browser mein WebGL disable karke test kiya: lightweight 2D canvas fallback automatically render hota hai.
- [ ] 3D visualizer chalte samay audio playback mein koi stutter ya frame drop nahi aata.
- [ ] Regression verified: REG-10.

---

### Phase 9 — Mobile PWA & Lifecycle Optimization
*Scope:* Web App Manifest, Service Worker caching for app shell, MediaSession lock screen integration, touch targets audit.
*Order note:* User decision: Phase 9 ko Phase 7/8 se pehle kiya (Phase 7 aur 8 abhi NOT STARTED). Real-device checklist: `docs/test-plans/PHASE_9_DEVICE_TEST.md`.
- [ ] App Android (Chrome) aur iOS (Safari) par "Add to Home Screen" karke standalone PWA ki tarah open hoti hai.
- [ ] Internet disconnect hone par PWA app shell aur cached vault bina blank screen ke load hota hai.
- [ ] Lock screen aur notification shade par MediaSession controls (track title, artist, artwork, play/pause/prev/next) work karte hain.
- [ ] Background playback behavior Phase 1.5 ke documented outcomes ke mutabiq consistent rehta hai.
- [ ] App update deploy hone par user ko update toast notification milta hai; stale cache lockup nahi hota.

---

### Phase 10 — End-to-End QA, Security & Release Readiness
*Scope:* Full regression test suite, cross-browser audit, bundle size analysis, security check, release readiness review.
*Laptop evidence (2026-11-30, a9c8780):* `docs/phase-reports/PHASE_10_LAPTOP_REPORT.md`. tsc/lint/359 tests/build green; secrets audit PASS (src, dist, git history, live JS, Vercel env); first-load JS ~337 kB gzip (BUG-009); live smoke in headless Chrome/Edge/Firefox PASS; 0 open P0/P1. New: BUG-034 (P2, `YOUTUBE_API_KEY` not set on Vercel), BUG-035 (P3, harness page in production). Phone, user's own browsers and release authorization **UNVERIFIED**.
*Follow-up (2026-11-30, user decisions):* BUG-009 FIXED: antd replaced with own Slider/Modal/Dropdown/SearchInput, first-load JS ~337 → ~180.5 kB gzip; desktop + mobile CDP click checks PASS (`tmp/antd/`). BUG-035 FIXED: `harness.html` out of production builds. BUG-034 ACCEPTED: no key for now, fallback off. Search instances: only 2 of 14 answered via the live proxy; 2 working ones added (`api.piped.private.coffee`, `invidious.materialio.us`). New BUG-036 (P3, per-frame synthetic scroll). Phone re-check of menus/modals/slider **UNVERIFIED**.
- [ ] Phase 1 se Phase 9 tak ke saare checklist items ka final regression verification pass hota hai.
- [ ] Cross-browser testing unhi browsers par jo user khud use karta hai (PC pe Chrome ya Firefox, phone pe Firefox); baaki browsers optional hain.
- [ ] Real mobile device aur desktop dono par testing complete hui.
- [ ] Codebase audit: koi hardcoded secret, API key ya Supabase `service_role` key client code mein present nahi hai.
- [ ] Production build bundle size optimized hai aur load time acceptable hai.
- [ ] `BUGS.md` mein koi bhi open P0 ya P1 severity issue nahi hai.
- [ ] User final deployment review aur release authorization deta hai.

---

### Post-v1 (Phase 10 ke baad) — Recommendations & Advanced Autoplay
*Scope:* SPEC Module I — Contextual Recommendations (time-of-day greetings, mood chips), continuous autoplay queue extension without duplicate loops. Deferred from v1 scope.
- [ ] Contextual mixes aur mood chips display hote hain. *(2026-12-01: time-of-day greeting + "Radio leans towards …" line + Home "For you this week" weekly mix built. Mood chips built same day: Home "Moods" (Chill, Romantic, Sad, Party, Workout, Focus), tap par hi fetch, tumhare top artists + mood words se 15 gaane, Radio wali ranking, 1 ghanta cache, "Play all". Desktop/mobile CDP check PASS (`tmp/moods/`, 22/22); phone UNVERIFIED; Hindi listening par mix quality UNVERIFIED.)*
- [ ] Queue khatam hone par similar tracks autoplay queue mein seamlessly append hote hain. *(2026-12-01: Radio, `src/hooks/useRadioAutoplay.ts`: 3 se kam gaane bache to 5 add; Settings switch. CDP check PASS; phone UNVERIFIED.)*
- [ ] Session play history ke aadhar par autoplay loop duplication avoid karta hai. *(2026-12-01: last 2h ke gaane, queue ke gaane, 2 baar skip kiye gaane bahar; artist cooldown. Unit tests PASS.)*
- 2026-12-01 review fixes (independent reviewer on f61cd4c): listening signal no longer marks the next song "ended" (player sets the song before its status), counts only real playback (no seeks), skips failed songs, closing the app records only streamed songs; repeats checked across every id of a video (quick-play, official-video swap) and "Artist - Song" titles; artist cooldown counts songs still queued and the new batch itself; late Radio answers re-checked (repeat/Radio off/cleared queue) and appended in one write; no fetch while the restored song is paused; un-liked songs not counted; related lookups follow search instance health; weekly mix waits 10 min after a failure and says when offline. Not fixed: a Radio answer that arrives after the last song already ended does not start playback (fetch starts with 3 songs left, so rare).
- 2026-12-01 mood chips round: lyrics/"Top Songs" jaise channels ke "Singer - Song" re-upload ab singer ke apne upload ka duplicate maane jaate hain (known artists se title key); BUG-036 fixed (see BUGS.md); vitest `.claude/**` (agent worktrees) skip karta hai.
- 2026-12-01 review fixes (independent reviewer on fb99bf8..e8ce6cd): a re-upload heard in the last 2h no longer comes back when the new batch knows the singer and the history did not (both title-key forms compared, heard/queued songs re-keyed with the batch's singers; the official upload of a song heard as a re-upload also stays out); "Singer - Unplugged/Live/Tribute/…" is not shortened to the generic word; video anchor mounted mid-slide is re-read when the slide ends. Desktop/mobile CDP re-run 22/22 PASS (`tmp/moods/run5.log`).
- Not possible here (told the user): Spotify-style audio features (YouTube audio can't be read; Spotify closed audio-features to new apps), beat-matched crossfade / pre-buffer (would need YouTube audio download, forbidden), server-side neural ranking (no server/data). On-device scoring from the user's own streams/skips/likes is used instead.

