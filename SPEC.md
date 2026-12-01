# SPEC.md — Music App Specification (Project 03)

Status: DRAFT (Pending User Approval — Phase 0)  
Target Order: Desktop first, then Mobile  
Primary Goal: Playback reliability > Library/Sync correctness > UI polish > 3D visualizers  

---

> **Note:** Ye project sirf personal use ke liye hai, paise kamane ke liye nahi.

## 1. Product Vision

A reliable, cross-device music web application combining full-length YouTube playback with user-owned local audio files. The app features synchronized lyrics, personal playlist management, offline playback for user-owned audio, seamless cross-device synchronization via secure pairing codes, and an optional 3D audio visualizer studio.

---

## 2. Frozen Decisions (Non-Negotiable)

| Area | Decision |
|---|---|
| **Primary Playback** | YouTube (Official IFrame Player API) + Local audio files (HTML5 Audio / Web Audio). Spotify integration is strictly link parsing and metadata resolution; no Spotify embed player. |
| **Audio Concurrency** | Exactly ONE audio source may produce sound at any given time. Starting any track immediately stops and unloads the previous source. |
| **Track Advance** | Tracks advance strictly upon the player's authoritative `ended` event. Under no circumstances may code advance tracks by comparing `currentTime` to estimated `duration`. |
| **Cross-Device Sync** | Device pairing via 8-character alphanumeric pairing code (0/O/1/I ke bina, format XXXX-XXXX) with a 10-minute expiry, rate-limited attempt throttling (attempts limit), and hashed storage. Supabase Row Level Security (RLS) is NEVER disabled. No `service_role` key in client code. |
| **Target Order** | Desktop first, Mobile second. |
| **Technology Stack** | React 19, TypeScript (strict mode), Vite, Zustand, Tailwind CSS, Three.js, Supabase, IndexedDB. Exact package versions will be locked and validated in Phase 1. |
| **Offline Storage** | Offline storage is exclusively restricted to audio files that the user legally owns and uploads locally. No downloading or ripping from YouTube or Spotify. |
| **App Architecture** | `App.tsx` remains lean (< 80 lines). State is partitioned into focused Zustand stores (`player`, `queue`, `library`, `ui`, `sync`). `src/adapters/` aur `src/stores/` mein koi React component, JSX, CSS ya UI library import nahi hogi. Components sirf stores se padhenge aur store actions chalayenge. Playback logic kisi component ke andar nahi likhna. |

---

## 3. Features & Acceptance Criteria ("Kab Maanenge Ki Ye Kaam Karta Hai")

### A. Playback
- **A1. YouTube Playback:** Search result ya YouTube link pe 1-click karne par audio/video 2-3 second mein bina extra click ke start ho jaye.
- **A2. Local Audio Playback:** User ka local audio file (MP3, WAV, M4A pakka; FLAC best-effort — Safari mein support limited) bina network ke turant play, pause aur seek ho sake.
- **A3. Single Audio Output:** YouTube se local file ya local file se YouTube switch karne par purana source turant stop ho aur dono ki aawaaz kabhi ek saath na aaye.
- **A4. Authoritative Track End:** Gaana poora aakhri second tak chale; gaana beech mein na kate aur next track tabhi start ho jab player ka actual `ended` event trigger ho.
- **A5. Player Controls:** Play, pause, seek bar, volume slider aur mute button har state mein synced rahein aur UI glitch na karein.
- **A6. Next / Previous Logic:** Next dabane par queue ka agla gaana chale; Previous default: 1 press = ALWAYS previous track from played history (`libraryStore.history`), not queue index; agar history empty ho to current track restart (`seek(0)`) ho. Settings mein optional toggle "Smart previous: 3s se zyada ho to restart" (default OFF) available hai.
- **A7. Shuffle & Repeat:** Shuffle mode ek cycle mein koi gaana repeat na kare; Repeat mode: Off, Repeat All, Repeat One strictly follow kare.
- **A8. Queue Management:** Queue mein gaane add, remove, reorder aur "Play Next" drag-and-drop ya buttons se smoothly kaam karein.
- **A9. Sleep Timer:** Set kiye gaye minutes baad ya current track khatam hone par playback smoothly pause ho jaye.
- **A10. Crossfade:** Crossfade transition strictly local audio files par chale; YouTube tracks par crossfade completely disable rahe.
- **A11. Playback Error Handling:** Unavailable ya restricted video aane par app freeze na ho, user ko clear alert dikhe aur optionally agla track play ho.

### B. Search and Discovery
- **B1. Music Query Search:** Song ya artist search karne par deduplicated music results aayein aur 1-click par gaana play ho.
- **B2. YouTube Link Direct Input:** Direct YouTube video ya playlist link paste karne par track/queue load ho; `/shorts/` link detect hone par clear message dekar reject kare.
- **B3. Spotify Link & Playlist/Album Resolution:** Spotify track, playlist, aur album links paste karne par metadata aur tracklist extract kare (__NEXT_DATA__ embed parser); tracks lazy-resolve hokar matched YouTube streams se play hon; match na milne par clean error message dikhaye.
- **B4. Search Provider Fallback:** Primary public proxy/API down hone par fallback provider activate ho; agar sab fail ho jayein to friendly error message dikhaye, app freeze na ho.
- **B5. Search History:** Pichhli search queries locally save rahein aur user unhe 1-click se re-run ya clear kar sake.

### C. Lyrics
- **C1. Synced Lyrics Display:** LRCLIB se synced lyrics load hon aur track ke playback time ke saath active line highlight aur auto-scroll ho.
- **C2. Click-to-Seek:** Lyrics ki kisi bhi line par click karne par audio turant us line ke timestamp par seek ho jaye.
- **C3. Track Change Reset:** Track change hote hi purani lyrics turant hat jayein; delayed API response kabhi naye gaane ke upar purani lyrics overwrite na kare.
- **C4. Missing Lyrics Fallback:** Agar lyrics available na hon to clean "No lyrics found" state dikhe aur audio playback bina rukawat chalta rahe.

### D. 3D Studio (Visualizers)
- **D1. Three Visualizer Scenes:** Three.js se bane 3 modes smoothly render hon: Vinyl Turntable (tonearm + 33 RPM rotation), Particle Wave Grid, aur Cyber Tunnel.
- **D2. Honest Mode Indication:** UI par saaf badge dikhe ki current visualizer "Live FFT" mode mein hai (sirf local audio ke liye) ya "Beat Simulation" mode mein hai (YouTube streams ke liye).
- **D3. Performance & Tab Throttling:** Background tab mein switch karne ya window minimize karne par 3D rendering pause ho jaye taaki GPU/CPU waste na ho.
- **D4. 2D Fallback:** Agar device pe WebGL fail ho ya user low-spec mode choose kare to lightweight 2D canvas animation chale.

### E. Library
- **E1. Playlists CRUD:** Nayi playlist banana, rename karna, delete karna, tracks add/remove/reorder karna bina duplicates ke work kare.
- **E2. Liked Songs:** Kisi bhi track ko like/unlike karna aur Liked Songs list mein instant update hona.
- **E3. Play History & Counters:** Recently played songs aur play count track hona.
- **E4. Persistence:** Hard refresh karne ya browser band karke dobara kholne par poora library data intact rahe.

### F. Offline Storage
- **F1. Local File Vault:** User ke uploaded audio files IndexedDB vault mein store hon aur internet off karke refresh karne par bhi bina rukawat play hon.
- **F2. Storage Meter & Quota Management:** Used storage aur browser quota progress bar mein dikhe; quota full hone par clean error handle kare aur individual tracks delete karne ka option de.
- **F3. Strictly Legal Scope:** Sirf user-supplied local audio offline store ho; YouTube ya Spotify streams ko download ya cache karne ka koi option na ho.

### G. Cloud Sync
- **G1. Device Pairing Code:** Phone aur PC ko 8-character alphanumeric code (0/O/1/I ke bina, format XXXX-XXXX) se pair karne par dono devices par same playlists aur liked songs load hon.
- **G2. Expiry & Throttling:** 10 minute purana code expire ho jaye, galat code reject ho, aur brute-force rokhne ke liye consecutive wrong attempts block hon (attempts limit), aur pairing code server par hashed format mein store ho.
- **G3. Isolation & Security:** Third unpaired device kisi doosre user ka data na dekh sake; Supabase RLS policies SQL level par verified hon.
- **G4. Conflict Resolution:** Dono devices par ek saath edit karne par silent data loss na ho; reconnect hone par offline changes cleanly merge hon.

### H. Mobile and PWA
- **H1. Responsive Shell:** Desktop par 3-column layout (sidebar nav / main content / video-lyrics dock); mobile screen par bottom nav aur compact/full-screen player bar.
- **H2. MediaSession API:** Phone ke lock screen aur OS notification panel par track title, artist, album art aur play/pause/next/prev controls kaam karein.
- **H3. Touch Targets:** Mobile UI mein har clickable button aur menu icon minimum 44x44px touch target follow kare.
- **H4. PWA Offline Shell:** PWA manifest aur service worker ke through app home screen par install ho aur offline hone par app shell smoothly load ho.

### I. Recommendations [Post-v1 (Phase 10 ke baad)]
*(v1 scope se deferred tha; user ne 2026-12-01 ko aage kiya: branch `recommendations`. Radio (I2/I3), time-of-day greeting + weekly mix (I1) built; mood chips abhi nahi. Sab on-device: listening signals `again-gain-reco-signals-v1`, weekly mix `again-gain-weekly-mix-v1`. YouTube audio kabhi read/download nahi hota, sirf related-video titles/ids.)*
- **I1. Contextual Recommendations:** Time-of-day greeting, mood chips aur recently played based mixes display hon.
- **I2. Continuous Autoplay:** Queue khatam hone par similar artist/genre ka track smoothly queue mein append ho bina current playback ko beech mein roke.
- **I3. No Loop Duplication:** Autoplay recommendations session history check karein taaki haal hi mein baje hue gaane repeat na hon.

---

## 4. UI Direction

UI ka look aur animations Resonix jaisa rahega:
- **Look & Theme:** Obsidian glassmorphism dark theme, album-art se extract hone wala dominant color ambient glow, aur track playing hone par animated equalizer indicator.
- **Motion & Transitions:** Smooth drawer/modal transitions, vinyl rotation animation, aur mobile swipe gestures (jaise bottom sheet dismissal / queue gestures).
- **Visual References:** Reference `reference/ui/` ke screenshots honge (Phase 3 review ke dauran user UI ko in screenshots se compare karke approve karega).
- **Allowed UI Libraries (Mix-and-Match Strategy):**
  - **Tailwind CSS:** Layout, typography, spacing, glassmorphic styling, responsive breakpoints.
  - **Ant Design (antd v6):** Phase 10 (BUG-009, 2026-11-30) mein hata diya; Slider, Modal, Dropdown, SearchInput ab `src/components/ui/` ke apne components hain (first-load JS ~337 → ~180 kB gzip). Naya antd import mat karo.
  - **React Bits:** Copy-paste TS + Tailwind components (Animated text/hero, ambient background).
  - **Framer Motion:** Micro-interactions, track hover, modal exit transitions, equalizer wave.
  - **Vaul:** Mobile Now Playing bottom drawer/sheet with swipe gestures.
  - **Lucide React:** Icons (`lucide-react`).

### UI & Architecture Rules:
1. **Strict UI Wrapper Boundary:** Saari external UI libraries (`antd`, `vaul`, `framer-motion`, `react-bits`) sirf `src/components/ui/` ke wrappers ke peeche rahengi. Baaki application components sirf in wrappers ko import karenge.
2. **Unified Design Tokens:** Color, spacing, radius sirf `src/index.css` ke CSS variables se control honge. Apne ui components (Slider, Modal, Dropdown) bhi sirf unhi CSS variables se style hote hain.
3. **Cherry-Pick Only:** (antd hat chuka hai.) Koi bhi badi UI library poori import nahi hogi; side-effect wali libraries (jaise vaul) barrel se nahi, seedhe lazy component se import hon.
4. **Performance & Battery Guard:** Maximum ek WebGL/heavy background allowed hai; mobile devices par WebGL band rahega (static CSS mesh/radial blur par fallback) aur `prefers-reduced-motion` mein saare heavy animations band honge.
5. **Playback Stability First:** Animations playback ko kabhi disturb nahi karenge (audio engine uninterrupted chalega, UI render ya gesture audio thread ko block nahi karega).

---

## 5. Mobile Playback Strategy (v1)

- **Adaptive Default Mode:**
  - Agar Firefox ya Brave browser detect ho to Video mode default ON rahega.
  - Baaki mobile browsers (Chrome, Safari) par audio-style UI (album art, ambient glow, lyrics) default rahega.
  - "Switch to Video" toggle hamesha UI par available rahega. Detection sirf initial default ke liye hai, user hamesha manually mode badal sakta hai.
- **Clear UI Note:**
  - Mobile UI par saaf note dikhega: *"Chrome/Safari par screen lock hone par YouTube gaana ruk sakta hai. Background ke liye Firefox/Brave ya local audio use karo."*
- **Local Audio:**
  - User ki apni local audio files background aur lock screen par 100% chalengi.
- **YouTube Audio-Stream Extraction:**
  - Piped/Invidious se YouTube direct audio-stream extraction **v1 mein NAHI hai**.
  - Ise *"Open Decision (user ka faisla baki)"* ke roop mein rakha gaya hai: isme Terms of Service risk aur public proxy instability/rate-limit ka risk shamil hai.

---

## 6. Regression Requirements (Guards Against Resonix & Vynora Bugs)

Ye wo critical bugs hain jo purane projects mein aaye the. Current project mein ye kisi bhi haal mein repeat nahi hone chahiye:

| Bug ID | Purana Issue | Current Project Requirement (Regression Guard) |
|---|---|---|
| **REG-01** | Song khatam hone se pehle hi beech mein cut ho jata tha (Premature track end). | Track change sirf aur sirf player ke official `ended` state event par hoga. 10 consecutive songs bina cut hue play hone chahiye. |
| **REG-02** | Code `currentTime >= duration - offset` calculate karke next track advance karta tha. | Poore codebase mein duration guessing se track switch karne ka ek bhi code path nahi hoga. |
| **REG-03** | Phone A ki playlist Phone B par nahi dikhti thi (Anonymous auth + RLS misconfiguration). | Supabase sync architecture mein device-pairing token system hoga jisme RLS policies script ke through verify ki jayengi. |
| **REG-04** | Page navigate karne par YouTube iframe unmount ho jata tha aur mobile par autoplay block ho jata tha. | YouTube iframe ek global singleton element rahega jo app load hone ke baad kabhi DOM se unmount nahi hoga. |
| **REG-05** | YouTube aur local audio ek saath play hone lagte the (Audio echo/overlap). | `PlaybackAdapterManager` har naya track play karne se pehle active adapter ko explicitly stop aur mute karega. |
| **REG-06** | YouTube iframe par crossfade volume logic chalne se audio glitch ho jata tha. | Crossfade strictly Web Audio / HTML5 audio adapter (local files) ke liye reserve rahega; YouTube adapter par crossfade disabled rahega. |
| **REG-07** | Ek public Piped/Invidious instance down hone par search crash ho jati thi. | Multi-provider fallback chain implement hogi. Agar saare proxies down hon to user ko graceful notification milegi, app crash nahi hoga. |
| **REG-08** | Search result card par click karne par gaana play nahi hota tha (extra dialogs ya silent failure). | Search card click handler seedhe `playerStore.playTrack(track)` call karega (1-click immediate play). |
| **REG-09** | Chhoti laptop screen par sidebar overflow ho jata tha aur playlists unreachable ho jati thi. | Layout CSS flexbox/grid containers strictly `min-h-0` aur `overflow-y-auto` handle karenge taaki kisi bhi screen height par content cut na ho. |
| **REG-10** | Fake visualizer ko real audio spectrum ki tarah present kiya jata tha. | UI par honest badge rahega: YouTube streams ke liye "Beat Simulation" aur sirf local decoded audio ke liye "Live FFT". |
| **REG-11** | Giant monolithic `App.tsx` jisme poori application ka state aur logic pack tha. | `App.tsx` maximum ~80 lines ka clean shell rahega. Saara state Zustand stores mein isolated hoga. |
| **REG-12** | Bina test run kiye "100% working / tests pass" claim kiya jata tha. | Koi bhi feature tab tak done nahi mana jayega jab tak terminal command output aur checklist verification na dikha di jaye. |

---

## 7. Non-Negotiables & Security Rules

1. **No Hardcoded Secrets:** Koi API key, Supabase service key ya secret commit nahi hoga. Hamesha `.env` aur `.env.example` use hoga.
2. **Never Disable RLS:** Supabase Row Level Security policy kabhi bypass ya disable nahi ki jayegi. Client mein `service_role` key kabhi include nahi hogi.
3. **Strictly No Media Piracy / Downloading:** YouTube ya Spotify ke streams ko offline cache ya download karne ka koi module nahi banega.
4. **No Premature Promises on Background Playback:** Chrome/Safari mobile par YouTube iframe lock screen par pause ho jata hai. Background playback YouTube ke liye Firefox aur Brave mobile par ya local audio files par kaam karega. App kabhi bhi Chrome/Safari par YouTube background playback ka fake promise nahi karega.
5. **No Blind Deployments:** Bina user ke review aur approval ke koi repo create, package install ya deployment execute nahi hoga.

---

## 8. Known Limits

1. **No Real FFT Access for YouTube/Spotify Streams:** YouTube IFrame Player aur Spotify web streams se real FFT access nahi milta (browser CORS/security limitations ke kaaran raw PCM frequency data inaccessible hai). Visualizers YouTube streams ke liye Beat Simulation use karte hain; live real FFT sirf user ke locally decoded audio files ke liye available hai.
2. **IndexedDB Quotas & Eviction:** IndexedDB ki quota hoti hai aur browser low disk space hone par data evict kar sakta hai.
3. **YouTube Terms of Service & Hidden Player:** YouTube ke terms hidden player se sirf audio sunne ko restrict karte hain; isliye ye strictly personal/portfolio project hai.
4. **Public Search Proxy Reliability:** Piped aur Invidious jaise public search proxies aksar down, rate-limited ya blocked hote hain; multi-provider fallback aur optional YouTube Data API key isliye zaroori hain.
5. **Phase 1.5 Real Device Spike Results (Background Playback):**
   - Chrome mobile pe YouTube IFrame lock hote hi ruk jata hai aur lock-screen widget gayab ho jata hai.
   - Native HTML5 `<audio>` (alag audio file) lock pe chalta rehta hai.
   - Firefox aur Brave mobile pe YouTube video background mein chalta raha (user ne dono par verify kiya).
   - PWA install ka test local IP/HTTP par nahi ho sakta (HTTPS chahiye), isliye Phase 9 mein deployed HTTPS link par hoga. iPhone testing abhi skipped.
   - **Phase 9 re-check (2026-11-29; Android 10, Chrome 158 UA, user's phone):** Chrome mein YouTube lock par phir ruka: hidden hone ke ~0.24s baad browser ne iframe pause kiya, app ka koi pause call nahi (phone log). Auralith ka local audio (Chrome, LAN debug page aur Vercel https dono) lock par chalta raha. Brave mein YouTube lock par chalta raha (~90s hidden). Verdict: app code ki galti nahi; Phase 1.5 wala browser behaviour hi hai. Details: `KNOWN_LIMITATIONS.md` §5.
6. **YouTube Hidden Player Container & Browser Autoplay:** YouTube player container offscreen/1px hone par browsers awaaz rok dete hain. Abhi workaround: container 200x112 par screen ke andar, opacity 0.001, z-index -1. Ye jugaad fragile hai aur YouTube ki official minimum player size (200x200) se chhota hai. Personal use ke liye accepted. Agar background audio kabhi ruke to pehle 200x200 try karo.
7. **Browser CORS on Public Search Proxies:** Browser se public instances CORS se block hain; dev mein Vite proxy chalta hai, deploy ke waqt (Phase 10) serverless proxy chahiye.
8. **Official Video Resolver Heuristics & Search Proxy:** Official video resolver heuristic hai (label channels + gates). Galat video bhi mil sakti hai ya official nahi mile to audio chalta hai; dock ke 'Wrong video?' menu se badal sakte ho. Live test mein 8 mein se 7 public search instances fail hue; search dev proxy ke zariye chalta hai.
9. **Lyrics Instrumental Interlude Heuristics:** Lyrics instrumental interlude is estimated and approximate using character-duration thresholds (`INTERLUDE_GAP_THRESHOLD = 10s`, `CHAR_SING_DURATION = 0.12s`, `MIN_LINE_SING_DURATION = 4s`), as LRCLIB does not provide explicit instrumental tags.
10. **Crossfade & Test Scripts Limits:** Crossfade sirf local audio files par hoga (YouTube iframe par possible nahi), Phase 6 mein. Test scripts (scratch/) mute Chrome se chalti hain (scratch/lib/launchChrome.mjs).
11. **Offline Playback & App Shell:** YouTube/Spotify gaane offline nahi chalte (download allowed nahi); sirf local vault files chalti hain. App shell ko offline kholna Phase 9 (PWA) mein implement hoga.
12. **Production Preview & Daily Use:** Daily use ke liye recommended command hai `npm run build && npm run preview` (production bundle optimized + search proxy enabled on preview).
13. **Public Search Instances & Production Server-Side Fallback:** Public search instances data-center IPs ko block kar sakte hain; production mein search ka reliable raasta server-side YouTube Data API fallback hai (`/api/yt-search`). YouTube API quota ka hisaab: `search.list` = 100 quota units per search query; free tier default allowance = 10,000 units/day (~100 search queries/day). YouTube ke terms: strictly personal/portfolio use.

---

## 9. Open Questions (Decisions & Answers)

1. **App Name:** Official application name is **“Auralith”** (formerly “Again-gain” during initial development phases).
2. **YouTube Search Fallback:** YouTube Data API key optional fallback ke roop mein `.env` mein provide ki ja sakti hai, strictly referrer-restricted hogi.
3. **Local Audio Supported Formats:** MP3, WAV, M4A pakka (guaranteed); FLAC best-effort (Safari mein support limited hai).
4. **Scope Confirmation for v1:** Recommendations module (I) post-v1 (Phase 10 ke baad) ke liye shift kiya gaya hai, baaki sab v1 scope mein intact hain.
5. **YouTube Audio-Stream Extraction (Piped/Invidious):** v1 mein NAHI hai. Open Decision (user ka faisla baki) ke roop mein likha gaya hai: terms-of-service risk aur provider instability ke risk ke sath.

