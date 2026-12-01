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

### BUG-018 — Resume/seek verification measured via store slider instead of native YouTube getCurrentTime()
- **Phase / Module:** Phase 5a / Playback & Seek
- **Severity:** P3
- **Status:** OPEN
- **Kya Hua (Summary):**
  Resume, seek aur background audio ki automated verification Zustand playerStore / Seekbar slider state se hui, YouTube iframe player ke native `player.getCurrentTime()` API se direct physical measure nahi hui.
- **Plan:**
  Phase 9 (Mobile PWA & Production Hardening) mein real physical devices (Android/iOS) par manual end-to-end background audio aur seek drift verification conduct karni hai.

---

### BUG-019 — Sleep timer expiry & volume fade verified via simulated clock
- **Phase / Module:** Phase 5b / Sleep Timer
- **Severity:** P3
- **Status:** OPEN
- **Kya Hua (Summary):**
  Sleep timer ka smooth fade-out (1.5s volume step-down) aur expiration playback pause logic automated Vitest fake-timers aur simulated time jumps se verify hua hai. Real 15+ minute wall-clock physical background run test pending hai.
- **Plan:**
  Phase 9 mein real physical device par phone screen lock karke 15 minute timer test karna hai.

---

### BUG-022 — Search results capped at maximum 100 tracks (Load more limit)
- **Phase / Module:** Phase 6 / Search / Pagination
- **Severity:** P3
- **Status:** OPEN
- **Kya Hua (Summary):**
  Search pagination with "Load more tracks (+20)" caps out at ~100 tracks per search session to protect client memory and prevent instance throttling.
- **Plan:**
  Future phase mein infinite scroll virtualization consider kiya ja sakta hai agar 100 se zyada tracks zaroori hon.

---

### BUG-023 — Production search YouTube Data API quota ceiling (~100 searches/day)
- **Phase / Module:** Phase 6 / Serverless API Fallback / Deploy Prep
- **Severity:** P3
- **Status:** OPEN
- **Kya Hua (Summary):**
  YouTube Data API v3 free tier default quota 10,000 units/day hai. Server-side `search.list` 100 units consume karta hai, isliye production fallback capacity ~100 direct search queries/day tak limited hai jab public instances down hon.
- **Plan:**
  Production usage badhne par Google Cloud Console se quota extension request karna ya caching layer expand karna.

---

### BUG-034 — Production server-side search fallback off: `YOUTUBE_API_KEY` Vercel par set nahi
- **Phase / Module:** Phase 10 audit / `api/yt-search.js` (deploy config, code nahi)
- **Severity:** P2
- **Status:** ACCEPTED (user decision 2026-11-30: abhi key nahi banani; fallback band rahega. Key baad mein kabhi bhi neeche wale Fix steps se add ho sakti hai, code change nahi chahiye.)
- **Kya Hua (Summary):**
  `https://auralith-snowy.vercel.app/api/yt-search?q=test` → HTTP 503 `{"error":"YouTube API key not configured on server"}`. Vercel project `auralith` mein sirf `VITE_SUPABASE_URL` aur `VITE_SUPABASE_ANON_KEY` env hain. Abhi search public instances se chal rahi hai (2026-11-30 live smoke: 20 results), par SPEC Known Limit 13 ke hisaab se instances block hon to production mein yahi fallback hai, aur wo band hai.
- **Kaise Repeat Kare:** upar wala URL kholo.
- **Expected:** key set ho to 200 + results (quota ~100 searches/day, BUG-023).
- **Fix:** user Google Cloud Console mein YouTube Data API v3 key banaye (sirf YouTube Data API tak restricted), Vercel → auralith → Settings → Environment Variables mein `YOUTUBE_API_KEY` (Production, Sensitive, VITE_ prefix NAHI) daale, phir redeploy. Key Claude type nahi karega. Ya user decide kare ki fallback nahi chahiye, tab ise Known Limit mein likh do.
- **Instances check (2026-11-30, `scratch/instance_probe.mjs`, query "arijit singh"):** live proxy (`/api/search-proxy`, Vercel IPs) se 14 mein se sirf **2** instances results de rahe the: `pipedapi.ducks.party`, `yt.chocolatemoo53.com`. Baaki 12: 403 / 502 / khaali 200 / DNS nahi / cert expired (laptop se bhi same). Piped docs ki public list (12 API URLs) aur 32 Invidious hosts probe kiye: 2 naye chale, `api.piped.private.coffee` (Piped) aur `invidious.materialio.us` (Invidious), laptop se 3/3 baar 11-20 results, thumbnails 200. Dono `instances.ts` (3rd/4th, pehli wave mein) aur `api/_allowlist.js` mein add. Deploy ke baad live proxy se: dono naye OK, `ducks.party` OK, `chocolatemoo53` ab 403 (ek ghante pehle chal raha tha), yaani abhi 16 mein se 3. **Risk:** fallback band hai aur search sirf ~4 public instances par hai; ye bhi band hue to search band.

---

## Phase 10 — Fixed (Awaiting User Re-test)

### BUG-036 — `useFollowAnchorAnimations` anchor na hone par har animation par 1 s tak per-frame synthetic scroll
- **Phase / Module:** Phase 10 (BUG-009 testing mein mila) / `src/hooks/useFollowAnchorAnimations.ts`
- **Severity:** P3
- **Status:** FIXED (needs re-test, branch `recommendations`)
- **Kya Hua (Summary):**
  Hook `animationstart`/`transitionrun` par 1 s tak har frame `document.documentElement` par synthetic `scroll` bhejta hai. Check `anchor && !target.contains(anchor)` hai, to jab page par `#video-nowplaying-anchor` hota hi nahi (desktop search/library), kisi bhi animation ya hover transition par ye loop chalta hai. Asar: `useRepositionVideo` har frame rect padhta hai (perf waste). Iski wajah se naya Dropdown chalte gaane mein khulte hi band ho jaata tha; wo Dropdown mein fix hai (BUG-009), hook nahi badla.
- **Kaise Repeat Kare:** desktop par gaana chalao, `addEventListener('scroll', e => console.log(e.target), true)`, koi bhi button hover karo: `HTML` target wale events aate hain.
- **Fix (2026-12-01):** loop sirf tab chalta hai jab animate hone wala element `#video-nowplaying-anchor` ya `#video-dock-anchor` ko contain kare (desktop dock bhi follow hota hai). Protected `useRepositionVideo.ts` nahi badla.
- **Evidence:** unit tests (`followAnchorAnimations.test.tsx`: koi anchor nahi → hover par 0 scroll; dock anchor → ~1 s follow phir band; purana drawer slide-up test PASS). CDP preview (`scratch/moods_bug036_checks.mjs`, `tmp/moods/`): desktop 6 hovers, 14 animation/transition starts, **0** synthetic scrolls; mobile 390x844 drawer: teeno animationstart par anchor pehle se DOM mein tha (1 ne use hold kiya), anchor 1053 → 276px, video ek frame peeche follow karta hai (useRepositionVideo agle rAF par likhta hai), final gap 0px.
- **Review fix (same day):** agar anchor slide shuru hone ke baad mount ho (slide ke beech Video on), to slide khatam hone par ek re-read (`animationend`/`transitionend`); unit test pehle fail, fix ke saath pass.
- **UNVERIFIED:** real phone par drawer khulte waqt video box (user check).

---

### BUG-009 — Initial JS bundle size exceeds target (~290 kB gzip transferred)
- **Phase / Module:** Phase 5a.1 / Performance Pass; fix Phase 10
- **Severity:** P3
- **Status:** FIXED (needs re-test: phone par menus, modals, volume slider)
- **Kya Hua (Summary):**
  First-load JS ~337 kB gzip tha (target < 200 kB). Sabse bada hissa `antd-vendor` (~205 kB gzip), jo sirf `src/components/ui/` ke 5 wrappers (ConfigProvider, Input, Slider, Modal, Dropdown) se aata tha.
- **Fix (2026-11-30, user decision "kar de"):**
  `npm uninstall antd`. `src/components/ui/` mein apne components, same props aur CSS variables:
  - `Slider`: native `<input type="range">`, `--range-fill` se bhara track; `onChangeComplete` native `change` event par.
  - `Modal`: portal, `role="dialog"` + `aria-modal`, Tab focus trap, Escape, backdrop (press backdrop par shuru aur khatam ho tabhi band), body scroll lock, band hone par focus kholne wale button par wapas.
  - `Dropdown` + `DropdownMenu`: portal; drawer (`[role="dialog"]`) ke andar khule to usi dialog mein render (vaul ka focus trap aur outside-tap ladte nahi); neeche khulta hai, jagah na ho to upar / right-align; arrows/Home/End; outside tap, Escape, resize par band; scroll par sirf tab band jab trigger sach mein hila.
  - `SearchInput`: native input, IME compose ke dauraan Enter search nahi karta, Clear button.
  - `ConfigProvider`: sirf `data-tier` + motion config.
  - vaul wala `Drawer` `ui/index.ts` barrel se hataya; `NowPlayingDrawer` seedha import karta hai, to vaul + radix lazy chunk mein.
- **Result (`npm run build`):** first-load JS **~180.5 kB gzip** (main 128.42 + motion-vendor 52.10), pehle ~337 kB. CSS 11.8 kB. `NowPlayingDrawer` lazy chunk 24.37 kB gzip (first paint ke baad).
- **Testing mein mila aur fix:** pehla Dropdown chalte gaane mein khulte hi band ho jaata tha. `useFollowAnchorAnimations` har frame synthetic `scroll` bhejta hai, menu ki apni fade-in animation se bhi (BUG-036). Pehla fix (trigger 2px se zyada hila to band) review mein kamzor nikla, neeche dekho. Ab menu sirf asli scroll (`isTrusted`) par band hota hai, aur tabhi jab scroll hone wala box trigger ko rakhta ho (`src/components/ui/menuScroll.ts`).
- **Verification:**
  - Unit: `src/test/uiPrimitives.test.tsx` (16 tests: 11 + 5 review ke baad).
  - Browser (preview build, headless Chrome CDP, asli mouse/touch events), output `tmp/antd/`:
    - `scratch/bug009_ui_check.mjs` desktop 1366x800: search + Clear, track menu viewport mein, Add to Playlist modal + Escape, outside click, sleep timer menu (15 min badge `14:59`, Turn off), volume click 25% → 0.2. Sab PASS, console errors 0.
    - Wahi mobile 390x844 touch: sleep timer menu Now Playing drawer ke dialog ke andar, pick ke baad drawer khula raha. Sab PASS, console errors 0.
    - `scratch/bug009_playlist_modal.mjs`: Create Playlist (autoFocus, Enter se create, scroll lock wapas), Delete Playlist (backdrop click band, Delete se hata). PASS.
  - Live (`6465b7b`): wahi teen scripts PASS (playlist script ek baar Library 3.5 s tak khaali mili, phir 2 probe + 2 rerun 1.0–1.6 s mein load; cause UNVERIFIED). Live cold load slow 4G: 4.8 s → 3.4 s, transfer ~400 → 242 KB.
    - Headless Firefox 161 (`scratch/bug009_firefox_slider.mjs`): app page par wahi class wale 2 slider daale, fill + thumb sahi dikhe, ArrowLeft x5 se 0.5 → 0.45. Supporting only (asli player bar nahi).
- **Independent review (2026-11-30, `27506b1..6465b7b`) aur fixes:**
  - Drawer mein video mode on ho to sleep timer menu upar khulkar video ke neeche chhup jaata tha. Video (`#yt-player-container`, z 30) drawer (z 25) ke upar hai, aur menu drawer ke andar render hota hai. CDP 390x844 par repro hua: "Sleep Timer" label aur "15 Minutes" video ke neeche the (`tmp/antd/drawer_video_menu_before.png`). Fix: `Dropdown` ka naya `avoid` prop. SleepTimerControl `#video-nowplaying-anchor` deta hai, to menu video ke upar nahi khulta aur bachi jagah mein scroll hota hai. Menu ab dialog ke box ke andar bhi rehta hai (cut nahi hota).
  - Scroll close: press animation (PressScale 0.95, row HoverLift 0.98) ke beech trigger naapne se baad mein rect 2px se zyada badal sakta tha, aur agle scroll par menu band ho jaata. Ab "trigger hila" wala check hata diya: sirf asli scroll, jo trigger wale box ka ho.
  - Drawer mein menu khula ho to Escape poora drawer band kar deta tha (Radix ka listener pehle chalta hai). Fix: `Drawer.tsx` `onEscapeKeyDown` mein menu khula ho to `preventDefault`. Pehla Escape sirf menu band karta hai, doosra drawer.
  - Menu item se modal khula (Track → Add to playlist) to modal band hone par focus `<body>` par chala jaata tha. Fix: item chalne se pehle focus trigger par wapas aata hai.
  - Escape ke baad focus PressScale ke wrapper div par jaata tha; ab button par. Menu mein Tab ab menu band karke focus trigger par deta hai (pehle `<body>`).
  - Search: Enter dabane par search do baar chalta tha (input aur container dono), aur IME guard container par nahi tha. Ab ek hi Enter path hai, composing check ke saath. Search button par Enter se double search nahi.
  - Do modal saath khule hon to scroll lock galat order mein band hone par atak sakta tha. Ab shared counter hai.
  - Nits: slider `touch-action: pan-y` (slider par vertical swipe page scroll karta hai), menu group ka accessible naam.
  - Naye tests (5) purane code par fail, naye par pass. Re-check, preview build, CDP: `bug009_ui_check.mjs` desktop + mobile sab PASS, 0 console errors (naye checks: modal ke baad focus trigger par, list ka asli scroll menu band karta hai, chalte gaane mein sleep menu 1.5 s baad bhi khula). `bug009_drawer_video_menu.mjs` 390x844: menu video se overlap nahi, drawer ke andar, touch swipe se menu ke andar scroll, Escape 1 menu / Escape 2 drawer: sab PASS (`tmp/antd/drawer_video_menu_after.png`). `bug009_playlist_modal.mjs` PASS.
  - Nahi kiya (chhote, note): slider ka dikhne wala tooltip ab nahi hai (value `title` aur `aria-valuetext` mein hai); iOS native range mein track par tap se jump nahi; trigger par ArrowDown se menu nahi khulta; modal khulne par scrollbar compensation nahi; press animation ke beech naapne se menu kuch px hat kar khul sakta hai.
- **UNVERIFIED:** real phone (Chrome/Brave) par menu, modal, slider ka feel; Safari mein slider ka look; Firefox mein asli player bar ka slider. Drawer ka Escape fix purane build par CDP se dobara nahi chalaya (code padh kar confirm).

### BUG-035 — Phase 2 test harness page production par bhi deploy hota hai
- **Phase / Module:** Phase 10 audit / `vite.config.ts`
- **Severity:** P3
- **Status:** VERIFIED (live)
- **Kya Hua (Summary):** `https://auralith-snowy.vercel.app/harness.html` → HTTP 200 (Phase 2 test page). Koi secret nahi tha.
- **Fix (2026-11-30, user decision "kar de"):** `vite.config.ts` ka rollup input ab sirf `index.html`. `npm run dev` abhi bhi `/harness.html` serve karta hai (scratch scripts ke liye); production build mein nahi. `npm run build` ke baad `dist/` mein sirf `index.html`.
- **Live check (deploy `dpl_8xsZRMNMcQA21PXkTMbbUG6QNwQ2` = `6465b7b`):** `/harness.html` → **404**; `/`, `/manifest.webmanifest`, `/sw.js` → 200.

---

## Phase 6.5 — Fixed (Awaiting User Re-test)

Phase 6.5 (Now Playing redesign) ke fixes. Status board par Phase 6.5 APPROVED (2026-11-25) hai. Baaki limitations: `KNOWN_LIMITATIONS.md`.

### BUG-024 — First play par video box khali / black (video nahi dikhta tha)
- **Phase / Module:** Phase 6.5 / VideoPositionController
- **Severity:** P1
- **Status:** FIXED (commits ca149ee, 44c74fd)
- **Kya Hua (Summary):** Pehli baar play karne par dock / now-playing ka video box khali rehta tha; reload ke baad hi video dikhta tha. Uske baad bhi first frame aane tak box black dikhta tha.
- **Root Cause:** Khali / black box first frame se pehle ka tha (round 6 ka poster isi ka fix hai). Round 5 mein maana gaya tha ki `#yt-player-container` async banta hai aur reposition effect missing container par bail out karta hai — ye galat tha: `index.html` mein container static `<div id="yt-player-container">` hai, to adapter ka async create kabhi hota hi nahi (correction 6.5.1).
- **Fix:** `useYtContainerReady` (MutationObserver) sirf safety guard hai: agar container kabhi baad mein aaye to reposition effect dobara chale. Asli fix: video poster (track art) mount se lekar current video id ke YT state 1 tak box ko cover karta hai, to black box nahi dikhta.
- **Test Added:** `src/test/phase6_5.test.tsx`, `src/test/videoPoster.test.tsx`.

### BUG-025 — Tests mein jest-dom matchers toot gaye ("Invalid Chai property")
- **Phase / Module:** Phase 6.5 / vite.config.ts (test setup)
- **Severity:** P2
- **Status:** FIXED (commit 96af546)
- **Root Cause:** `resolve.preserveSymlinks: true` (Windows par lower-case `c:\` se build ke liye zaroori) vitest mein Node se vitest/chai do baar load karwata tha; jest-dom galat `expect` ko extend karta tha.
- **Fix:** `preserveSymlinks: !process.env.VITEST` — build ke liye on, vitest mein off.

### BUG-026 — Film-cut (chhota) official video gaana kaat deta tha
- **Phase / Module:** Phase 6.5 / Video Resolver
- **Severity:** P2
- **Status:** FIXED (commit 03339dd) — user decision: "poora gaana pehle"
- **Kya Hua:** Player ki awaaz video se aati hai; film-cut video (e.g. Ruaan YRF "Full Song" 187s vs audio 258s) chune jaane par gaana adhoora chalta aur lyrics timing khisak jaati.
- **Fix:** Duration gate 0.9x–1.3x of audio bina film-cut exception ke rakha; reject hone par full-length audio chalta hai aur chip "Official video nahi mila · poora gaana chal raha hai" dikhta hai. "No official video" verdict sirf tab 6h cache hota hai jab results aaye aur sab reject hue; failed/empty searches cache nahi hote.
- **Test Added:** `src/test/videoResolverOfficial.test.ts`, `src/test/noOfficialVideoChip.test.tsx`.

### BUG-027 — "- Topic" art track ko official video maan liya jata tha
- **Phase / Module:** Phase 6.5 / Video Resolver
- **Severity:** P3
- **Status:** FIXED (commit 03339dd)
- **Kya Hua:** Search instances "- Topic" art tracks ko plain artist name ke saath list karte hain (Main Tera Boyfriend: 3M-9ELwSYRo), to resolver unhe official video samajh leta tha (sirf poster wali video).
- **Fix:** Jab YouTube chuni hui video ka channel "- Topic" bataye, wahi chalti rehti hai (poora gaana) lekin "no official video" mark aur cache hoti hai. Pasted videos ko nahi chhuta.
- **Test Added:** `src/test/noOfficialVideoChip.test.tsx`.

### BUG-028 — Mobile drawer khulte waqt ~0.75s video box khali
- **Phase / Module:** Phase 6.5 / NowPlayingDrawer / useFollowAnchorAnimations
- **Severity:** P2
- **Status:** FIXED (commit f36f838)
- **Root Cause:** Drawer CSS slide-up animation ke dauran anchor move hota tha par koi scroll/resize/mutation event nahi aata, to fixed video container peeche reh jata tha.
- **Fix:** Anchor wale element par animationstart/transitionrun ke baad 1s tak har rAF par scroll event dispatch hota hai, to video drawer ke saath slide karta hai (protected `useRepositionVideo` unchanged).
- **Test Added:** `src/test/followAnchorAnimations.test.tsx`.

### BUG-029 — Dev par play ke baad video box ~7s der se aata tha
- **Phase / Module:** Phase 6.5 / MainContentView (route loading)
- **Severity:** P3
- **Status:** FIXED (commit dfc6313)
- **Root Cause:** Now-playing route ke modules ~30 in-flight video-search proxy requests ke peeche connection ka intezaar karte the (HTTP/1.1 par 6 per origin): play se video box tak 6.98s.
- **Fix:** Route idle time par (`requestIdleCallback`) pehle hi load ho jata hai: 0.66–0.71s.

### BUG-030 — Official video ka title lyrics lookup mein (video-version lyrics)
- **Phase / Module:** Phase 6.5 / playerStore / lyricsStore
- **Severity:** P2
- **Status:** FIXED (commit f36f838)
- **Kya Hua:** DARKHAAST official video (432s) audio (375s) se lambi hai; aur video ka title ("… Full Video Song | SHIVAAY") / channel (T-Series) gaane ki jagah likh diya jata tha, to LRCLIB galat title se search hota tha.
- **Fix:** Official video chalte waqt playerStore title/artist/length nahi badalta. Synced lyrics video ke liye timed LRCLIB candidate (±8s) lete hain; warna lyrics header "Video version" + one-click "Audio par chalao" dikhata hai. Auto-switch default off.
- **Test Added:** `src/test/videoVersionLyrics.test.tsx`.

### BUG-031 — Mobile drawer scroll karne par video drawer ke top edge ke bahar
- **Phase / Module:** Phase 6.5 / NowPlayingDrawer / useClipVideoToDrawer
- **Severity:** P2
- **Status:** FIXED (round 9)
- **Kya Hua:** 390x844, drawer Video tab: drawer content 300px scroll hone par fixed video container 144px drawer ke header ke upar dikhta tha (container y=60, drawer visible area top 204).
- **Fix:** `useClipVideoToDrawer` container par `clip-path: inset(...)` lagata hai — anchor ke clipping ancestors (drawer ke scroll areas) ke rect se, har scroll/resize/mutation par rAF mein. Playback nahi rukta (YT state 1, currentTime badhta raha). Drawer ke bahar (desktop dock / now-playing) clip-path nahi lagta. Protected `useRepositionVideo` unchanged.
- **Test Added:** `src/test/clipVideoToDrawer.test.tsx`.
- **Verified On:** 25-Nov-2026, Chrome CDP mobile emulation: scroll 0 / 120 / 300px par 0px bahar (pehle 300px par 144px). Desktop dock/now-playing regression: 0 FAIL, clip-path kabhi set nahi.

### BUG-032 — Queue item mein official video ka title/channel
- **Phase / Module:** Phase 6.5 / queueStore
- **Severity:** P2
- **Status:** FIXED (round 9)
- **Kya Hua:** BUG-030 ka guard sirf playerStore mein tha; YouTubeAdapter queue item mein bhi video ka title/channel likhta tha, to next → previous se wapas aane par LRCLIB video ke title se search hota.
- **Fix:** `queueStore.updateTrackMeta` mein wahi guard: us track ka current `resolvedFrom` 'official' ho to title/artist nahi badalte (queue aur originalQueue dono). Adapter unchanged.
- **Test Added:** `src/test/queueTitleGuard.test.tsx`.
- **Verified On:** 25-Nov-2026, Chrome CDP (preview build): DARKHAAST official → Next → lyrics cache clear + reload → Previous: queue item "DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)" / "Mithoon"; lyrics synced (LRCLIB, exact).

### BUG-033 — Official video chhota (film cut) ho to video dekhne ka koi raasta nahi
- **Phase / Module:** Phase 6.5 / Video Resolver / NoOfficialVideoChip
- **Severity:** P2
- **Status:** FIXED (6.5.1; user decision: default poora gaana, ek click se video, ek click se wapas)
- **Kya Hua:** Ruaan (Tiger 3): YRF official "Full Song" 3:07 hai, gaana 4:18. BUG-026 ke baad sirf artwork wala audio chalta tha; video dekhne ka option nahi tha.
- **Fix:** Resolver jo official video sirf length ki wajah se reject kare (baaki saare gates pass), use "no official video" verdict ke saath yaad rakhta hai. Note ab "Official video 3:07 ka hai · poora gaana chal raha hai" + **Video dekho** button dikhata hai; click se wo video chalta hai aur us gaane ke liye yaad rehta hai. Video chalte waqt note "Official video (3:07) · gaana chhota hai" + **Poora gaana** button: override hata kar (`resetOverrideToAuto`, permanent audio-only nahi) poora gaana chalta hai aur note + Video dekho wapas aata hai; lyrics "Video version" note ka "Audio par chalao" film cut par yahi karta hai. Mobile drawer: video ke upar wale button ka tap ab drawer band nahi karta (`Drawer` `onPointerDownOutside` `#yt-player-container` ko ignore karta hai). Override key queue track aur playing track dono ke liye ab ek hi hai (`audio:<id>`), purani `id:` key padhi jaati hai. Purane cache verdicts (cut field ke bina) dobara resolve hote hain.
- **Test Added:** `src/test/officialVideoCut.test.tsx`, `src/test/officialVideoCutReturn.test.tsx` (Poora gaana, lyrics button, drawer tap, `id:` key migration).
- **Verified On:** 25-Nov-2026, Chrome CDP (preview build): Ruaan → note + button → YRF OPazrdwYAm0 chala (YT state 1); lyrics synced + "Video version" note; reload ke baad Play par wahi video. 6.5.1: dock (1536x770), now-playing aur mobile drawer (390x844, touch) — Video dekho → YRF 186s → Poora gaana → Topic pZNYseeuV3g 258s, note + Video dekho wapas, override `{}`; reload ke baad bhi poora gaana. Purani `id:yt-pZNYseeuV3g` audio-only key localStorage mein: audio chala, note/button nahi.

---

## Fixed and Verified (Awaiting User Re-test)

### BUG-021 — Official video resolver may classify trusted re-uploaders as official (e.g. "David Dean Burkhart" for "Blinding Lights")
- **Phase / Module:** Phase 4 / Phase 5b / Video Resolver
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  Official video resolver Tier A heuristics mein agar track non-film ho aur video title exact ho, to high-relevance non-official channels ko Tier A match mil jata tha.
- **Fix:**
  Channel trust validation tightened in Phase 6; audio track preserved as fallback and manual 'Wrong video?' override enabled in dock.

### BUG-006 — Bottom player bar center outline dabba (~40x8px)
- **Phase / Module:** Phase 3c / PlayerBar / Seekbar
- **Severity:** P3
- **Status:** INVALID (external overlay)
- **Kya Hua (Summary):**
  Bottom player bar ke seekbar ke beech ek chhota outline dabba (~40x8px) hamesha dikhta tha. Investigation & confirmation se clear hua ki ye Auralith (formerly Again-gain) application ka bug nahi tha, balki user ke desktop par chal rahe external application (Wispr Flow) ka screen overlay tha.
- **Root Cause (After investigation):**
  External desktop overlay (Wispr Flow). App code mein koi persistent dabba nahi tha.
- **Fix:**
  Bug marked as INVALID. Seekbar accessibility preserved (mouse/touch click par no outline, Tab focus-visible par patli inside ring).
- **Test Added:**
  `src/test/phase5a.test.tsx` (Seekbar accessibility & mouse click outline guard test).
- **Verified On:**
  04-Nov-2026 / 05-Nov-2026, Headless Chrome CDP.

---

### BUG-016 — Suggestions dropdown typing regression
- **Phase / Module:** Phase 4 / Phase 5a / useSearchController
- **Severity:** P2
- **Status:** FIXED
- **Kya Hua (Summary):**
  Mobile (390x844) aur Desktop par query type karne par suggestions dropdown open nahi hota tha jab purani submitted query retain rehti thi.
- **Root Cause (After investigation):**
  `lastSubmittedQueryRef.current` input clear hone ke baad bhi clear nahi hota tha, jisse wahi query dobara type karne par suggestions suppress ho jati thi.
- **Fix:**
  `useSearchController.ts` mein `trimmed.length === 0` hone par `lastSubmittedQueryRef.current = null` reset kiya.
- **Test Added:**
  `scratch/test_sugg_browser.mjs` / `scratch/test_sugg_desktop.mjs` (Headless Chrome CDP typing "arijit" opens 6 options).
- **Verified On:**
  04-Nov-2026, Headless Chrome CDP.

---

### BUG-017 — YouTube Link Paste duration mismatch (--:-- or 1:52 vs 1:51)
- **Phase / Module:** Phase 5a / videoDetails & searchService
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  `https://youtu.be/8BNI6SjmHOA` link paste karne par duration 0 ya `--:--` dikhta tha kyunki public Piped instances ke `/streams/` endpoint bot challenge se blocked the, aur search endpoint 111.6s ko 112s (1:52) round karta tha jabki YouTube 1:51 (111s) display karta hai.
- **Root Cause (After investigation):**
  Piped `/streams/` blocked by bot detection; Piped `/search?q=...` fallback missing in `videoDetails.ts`.
- **Fix:**
  Added Piped `/search?q=${videoId}` fallback in `videoDetails.ts`, returning duration `111` for `8BNI6SjmHOA` formatting to `1:51` across row, queue, and player bar.
- **Test Added:**
  `scratch/test_link_paste.mjs` (direct link search returns 111s -> 1:51).
- **Verified On:**
  04-Nov-2026, Headless Chrome CDP & node integration test.

---

---

### BUG-011 — playerStore currentTime frequent persist to localStorage (har ~250ms)
- **Phase / Module:** Phase 4 / playerStore
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  `playerStore` playback time update har ~250ms par poore state ko `localStorage` mein write karta tha.
- **Root Cause (After investigation):**
  Zustand persist middleware synchronous storage par har state mutation par setItem trigger karta tha.
- **Fix:**
  `throttledPlayerStorage.ts` create kiya gaya: storage writes are throttled to 5000ms and flushed immediately on `pagehide` and `visibilitychange (hidden)`.
- **Test Added:**
  `src/test/phase5a.test.tsx` (throttles rapid 250ms progress updates and flushes on flushPlayerStorage or pagehide).
- **Verified On:**
  04-Nov-2026, Vitest unit test suite.

---

### BUG-014 — "Ghar Aaja" aur "Agar Tum Saath Ho" ke liye official video match nahi mila (audio fallback)
- **Phase / Module:** Phase 4 / videoResolver
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  Strict version guard aur artist trust gates ki wajah se public candidate pool mein koi authentic Tier A/B video qualify nahi hui thi.
- **Fix:**
  Dock ke "Wrong video?" dropdown menu mein "Paste YouTube link" button aur `DockPasteModal` implement kiya gaya. Valid video URL parse karke track ka videoId override karta hai aur per-track override storage mein persist hota hai.
- **Test Added:**
  `src/test/phase5a.test.tsx` (DockPasteModal triggers onConfirm with parsed video ID on valid YouTube link).
- **Verified On:**
  04-Nov-2026, Vitest unit test suite.

---

### BUG-015 — SearchView.tsx (149 lines) aur Dock.tsx (148 lines) line-limit boundary par hain
- **Phase / Module:** Phase 4 / Components
- **Severity:** P3
- **Status:** FIXED
- **Kya Hua (Summary):**
  `SearchView.tsx` aur `Dock.tsx` 150-line engineering constraint ke bohot close the.
- **Fix:**
  `SearchView.tsx` ko `useSearchController.ts` hook aur subcomponents mein split kiya (ab 80 lines). `Dock.tsx` ko `DockHeader.tsx`, `DockStatusRow.tsx`, `DockPasteModal.tsx` mein split kiya (ab 89 lines).
- **Verified On:**
  04-Nov-2026, Line count audit script: all components < 150 lines, App.tsx < 80 lines.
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

