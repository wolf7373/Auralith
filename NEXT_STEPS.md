# Auralith: aage ka plan, recommendations aur suggestions (2026-12-01)

Ye file isliye hai ki trial khatam hone ke baad bhi pata rahe ki aage kya banana hai, kis order mein, aur kaise.
Naya session pehle `CLAUDE.md` (rules) aur `PROJECT_CONTEXT.md` (history, §13 = UI v2) padhe, phir ye file.

---

## 1. Abhi kahan hain

- `main`: live app (`auralith-snowy.vercel.app`).
- `recommendations`: Radio, weekly mix, mood chips on Home (`src/services/reco/*`). WIP, approve nahi hua.
- `redesign`: UI v2 "Aura Monolith". Foundation, Now Playing, Home, Search, Library ban chuke hain, review fixes bhi. WIP, approve nahi hua.
- **Pass 2 progress (2026-12-01, har step ki detail `PROJECT_CONTEXT.md` §13 mein):**
  - HO GAYA: Playlist page v2 + search typing par specks ka pull (`d1e102b`)
  - HO GAYA: Settings v2 (`d37de5a`)
  - HO GAYA: Desktop sidebar, right panel (dock) aur Queue v2 (`2f74d44`)
  - HO GAYA: Lyrics v2 look: dock, phone sheet, focus view (`1604688`)
  - HO GAYA: Saare components se Tailwind rang hata ke CSS vars, plus guard test `themeTokens.test.ts` (`957212e`)
  - HO GAYA: gsap main bundle se bahar (lazy `src/motion/stageMotion.ts`), main 518 → 446 kB (gzip 165 → 136 kB)
  - HO GAYA: Halka stage: 4 GB ya kam RAM wale phone par kam specks (240) aur pixel ratio 1; frames dheeme hon to stage khud pixel ratio ghatata hai (`src/stage/frameBudget.ts`)
  - BAAKI: Spotify import page ka poora v2, onboarding/khaali screens, Devanagari display font, independent review, phir user approval
  - Naye agent ke liye prompt: `HANDOFF_PROMPT.md`

---

## 2. Aage ka plan (is order mein)

### 2.1 UI v2 pass 2: baaki screens naye look mein
Abhi sirf 5 screens nayi hain. Baaki purane style mein hain:
- Settings (saare sections glass panels, aura switch, Unbounded heading + Hindi line)
- Playlist page (bada cover collage, aura glow, Play/Shuffle Chalk buttons, virtual list)
- Queue aur Lyrics sheets
- Desktop: sidebar aur right panel (video + queue) glass/aura style mein
- Spotify import page, onboarding aur khaali screens

**Kaise:** wahi tareeka jo pehle 5 screens mein chala. Har screen ek step, ek WIP commit. Shared pieces dobara use karo: `SectionHeader` (Unbounded h2), `FilterChips` (sliding pill), `VirtualRows` (lambi list), `LocalCover` (drawn cover), glass classes aur `--aura-*` vars. Naya component 150 lines se chhota.

### 2.2 `recommendations` ko `redesign` ke saath jodna
- Dono branch ye 5 files badalti hain: `FilterChips`, `HomeGreeting`, `HomeTrackCard`, `HomeView`, `PlayAgainRow`. Haath se merge karna padega.
- **Kaise:** `redesign` par `git merge recommendations` (main par nahi). Conflict mein v2 wala `HomeTrackCard` aur Home order rakho (card ka API dono mein same hai: `{track, onPlay}`). Uske upar "For you this week", mood chips aur mix rows `SHELF_ROW` (`src/components/views/homeShelf.ts`) ke saath daalo. Mood chips ko v2 `FilterChips` ki sliding pill do.
- Recommendations ke tiles ko aura glow do: mix ke pehle gaane ka cover → `fast-average-color` → tile ke border/glow mein.

### 2.3 UI v2 ki chhoti cheezein (code)
- ~~`pulse()` unused~~: HO GAYA, search typing par chalta hai (`d1e102b`).
- Main bundle 500 kB se upar hai. **Kaise:** `director.ts` ko `import()` se lazy load karo (stage ki tarah, first paint ke baad). gsap uske saath alag chunk mein chala jaayega.
- `ogl` package ab kahin use nahi hota (`src` mein koi import nahi). Hatana ho to pehle poochna, phir `npm uninstall ogl`.
- Hindi titles abhi Poppins Bold mein dikhte hain (Unbounded mein Devanagari nahi). Ek Devanagari display font Google Fonts CSS se, `font-family` fallback list mein Unbounded ke baad. Koi npm package nahi.
- Kamzor phones ke liye stage halka: `src/stage/specks.ts` mein specks count tier ke hisaab se, aur `low` tier ki seema thodi upar (jaise 4 GB RAM).

### 2.4 Release
- Purane phases (9, 7, 6b, 10) close karo.
- Sab approve hone ke baad `redesign` (recommendations ke saath) ko `main` mein merge karo, sirf user ki "haan" ke baad.
- Phir tags lagao aur live site update.

---

## 3. Aage ki badi cheezein (soch ke, har ek ka kaise)

Har feature ko ek "phase" ki tarah karo: alag branch (`feature/<naam>`), WIP commits "(not approved)", user approve kare tab merge. Naya npm package kisi mein nahi chahiye, jahan chahiye wahan likha hai "pehle poochna".

### 3.1 Lyrics v2 (karaoke jaisa)
- **Kya:** Now Playing par bade Unbounded lines. Chal rahi line aura mein chamke, baaki dhundhli. Hindi / Roman toggle.
- **Kaise:** lyrics pehle se aate hain (`src/services/lyrics/`: lrclib, captions, pasted; `lrcParser.ts` line times deta hai). `lyricsStore` + `playerStore` ka current time padho, current line index nikaalo (binary search). Naya `NowPlayingLyricsV2` component: list ko gsap se scroll karo taaki current line beech mein rahe. Roman ke liye `transliterate.ts` pehle se hai. Reduced motion mein seedha jump.
- **Dhyan:** current time store se lo, audio element se kabhi nahi (no audio reaction rule). Line tap karne se us time par seek.

### 3.2 Queue v2
- **Kya:** glass list, pakad ke order badlo, side swipe se hatao, "Undo" toast.
- **Kaise:** `queueStore` mein reorder/remove pehle se hain. framer-motion `Reorder.Group` (package pehle se hai) se drag. Hatane par `sonner` toast "Undo" jo purani jagah wapas daale. 60 se zyada gaane hon to `VirtualRows`, aur tab drag sirf handle se.
- **Dhyan:** chal raha gaana hatane par kya ho, wo `queueStore` ki purani logic se hi chale.

### 3.3 Playlist collage cover
- **Kaise:** naya `PlaylistCover` component: playlist ke pehle 4 alag covers ka 2x2 CSS grid (`TrackArtwork` dobara use). 1 gaana = poora cover, 0 = drawn cover jaisa `LocalCover`. Library wall (`PlaylistGallery`) aur Playlist page dono mein lagao. Aura pehle cover se.

### 3.4 Share card (image)
- **Kya:** gaane ka sundar image card: cover, title, artist, aura colours. WhatsApp/Instagram par share.
- **Kaise:** canvas 2D par draw karo (cover image + aura gradient + text), `canvas.toBlob()`, phir `navigator.share({ files: [file] })`; jahan share nahi hota wahan download. `i.ytimg.com` CORS `*` bhejta hai, to canvas "tainted" nahi hoga (`crossOrigin = 'anonymous'` lagao). Local file ke liye vault ka blob ya drawn cover.
- **Dhyan:** card par koi fake data nahi (no "Hi-Res" etc.). Link mein koi personal info nahi.

### 3.5 Smart playlists (khud bhar jaane wali)
- **Kya:** "Is mahine sabse zyada", "Liked par 30 din se nahi suna", "Sirf Hindi", "Sirf FLAC files".
- **Kaise:** playlist ke saath ek `rule` object save karo (type + value), gaane har baar calculate ho. Data: likes aur playlists `libraryStore` se, plays `again-gain-reco-signals-v1` se (recommendations branch, 500 events), Hindi ke liye `scriptDetector.ts`, format ke liye vault ka `mime`.
- **Dhyan:** `libraryStore` ka naam `again-gain-library-storage` kabhi nahi badalna; naya field zustand persist `version` + `migrate` se add karo taaki purana data na tute.

### 3.6 "Aura Wrapped" (mahine / saal ka recap)
- **Kya:** story jaisi slides: top artists, kitne minute, sabse zyada suna gaana, tumhara "aura colour".
- **Kaise:** abhi `history` sirf 100 alag gaane rakhti hai, ginti ke liye kaafi nahi. Ek naya play log chahiye: `AgainGain_Vault` mein naya object store `plays` (DB version 1 → 2, naam wahi), har play ka `{trackId, artistKey, seconds, at}`. Artist naam ke liye reco ka `artistKey.ts`. Slides framer + gsap, end mein share card (3.4).
- **Dhyan:** DB upgrade mein purana `vault_audio` store bilkul na chhuo, sirf naya store banao. Data sirf device par.

### 3.7 Local files v2
- **Embedded cover art:** abhi local files ka drawn cover hai. MP3 (ID3 APIC) aur FLAC (PICTURE block) se asli cover nikaal ke vault mein blob save karo. **Kaise:** `src/services/vault/audioMetadata.ts` mein chhota parser (pehle 512 KB padho), package nahi.
- **Folder import:** Desktop Chrome par `showDirectoryPicker()`, baaki jagah `<input webkitdirectory>`. Duplicate pehle se `dedupeKey` se rukte hain.
- **Asli waveform (sirf local files, spec mein hai):** file ka blob ek baar `OfflineAudioContext.decodeAudioData` se decode karo, ~200 peaks nikaalo, vault mein save. Seekbar par wo waveform dikhao.
- **Dhyan:** decoding hamesha file ke blob se, chal rahe audio element se kabhi nahi (no Web Audio on the playing element). Vault DB version upgrade 3.6 ke saath ek hi baar karo.

### 3.8 Recommendations v2
- **Kya:** "Because you liked X" rows, "Radio from this artist", aur har gaane par chhota sa "kyun ye gaana" label.
- **Kaise:** sab `src/services/reco/` mein device par hi. `rank.ts` mein skip/like ka weight daypart (`daypart.ts`) ke hisaab se seekho. "Because you liked" = liked gaane ka artist → `candidates.ts` se related. Label ranking ke sabse bade reason se.
- **Dhyan:** search instances flaky hain, fetch kam aur cache lamba rakho. Koi server ya naya API key nahi.

### 3.9 Cloud sync v2
- **Kya:** likes/playlists ke alawa settings aur play log bhi sync, Home par chhota sync status.
- **Kaise:** nayi migration `supabase/migrations/0005_*.sql`, RLS wahi pattern (`group_members` se). `src/services/sync/syncItems.ts` mein naye item types, conflict par `updatedAt` wala jeete. Supabase MCP se migration lagao, phir advisors check.
- **Dhyan:** limits (`0004_push_order_and_limits.sql`) ka dhyan rakho; play log bada hota hai, sirf summary sync karo.

### 3.10 PWA ki taakat
- **Share target:** YouTube app se "Share → Auralith" karo, gaana Auralith mein bajne lage. **Kaise:** `public/manifest.webmanifest` mein `share_target` (GET, `url` / `text` param), app mein ek route jo link se video id nikaale aur play kare. Sirf installed app par chalta hai.
- **App shortcuts:** home screen icon dabane par "Search", "Liked songs", "Shuffle all". Manifest mein `shortcuts`.
- **Desktop mini player:** Chrome ka Document Picture-in-Picture: chhota "hamesha upar" window sirf controls + cover + aura. YouTube iframe ko wahan mat le jao (reload ho jaata hai), sirf controls.

### 3.11 Keyboard aur command palette (desktop)
- **Kaise:** `Ctrl+K` par Radix Dialog: gaana search, "Play liked", "Open settings", "Sleep 30 min". `?` dabane par shortcuts ki list. Abhi wale shortcuts (`useArrowKeySkip`) ke saath ek jagah register karo taaki takraayen nahi.

### 3.12 Themes aur Hindi UI
- **Themes:** "Calm" (stage band, sirf halka gradient), "Pure black OLED", "High contrast". `settingsStore` mein field, `index.css` mein `[data-theme]` ke CSS vars. Components mein hex nahi, sirf vars, to theme bas vars badlega.
- **Hindi UI:** `src/config/strings.ts` mein do dictionary (en / hi), ek chhota `t()` helper, package nahi. Gaanon ke naam waise hi rahenge.

### 3.13 Performance aur speed
- Har route `React.lazy` (Search aur Library pehle se lazy hain, baaki dekho).
- Fonts `font-display: swap` + sirf zaroori weights.
- Stage: tab chhupne par, pause ke 10 s baad aur reduced motion par pehle se rukta hai; battery saver mode mein (`navigator.getBattery`, jahan ho) bhi rok sakte ho.

---

## 4. Ye kabhi nahi karna (soch ke, taaki galat raasta na pakdo)
- **Equalizer / bass boost / audio visualizer from real audio:** playing element par Web Audio lagana padega, jo rule ke khilaf hai aur lock-screen playback tod sakta hai.
- **YouTube gaane download / offline:** YouTube audio extract karna mana hai. Offline sirf local files.
- **Naye background tricks** (zyada silent audio, hidden video, etc.): user ne mana kiya hai.
- **Fake badges** (Hi-Res, Dolby, Lossless), profile avatar, voice search: mana hai.

---

## 5. Aage ka roadmap (release ke baad)

1. **v1.1**: UI v2 pass 2 + recommendations merge + Lyrics v2 + Queue v2 + playlist collage.
2. **v1.2**: Local files v2 (asli covers, folder import, waveform) + smart playlists.
3. **v1.3**: Recommendations v2 + Aura Wrapped + share card.
4. **v1.4**: Cloud sync v2 + PWA share target / shortcuts / mini player.
5. **v1.5**: Command palette, themes, Hindi UI.

---

## 6. User ke faisle jo baaki hain

- Resonix live site abhi bhi Auralith ka code chala rahi hai. Vercel dashboard se sahi deployment promote karna hai (sirf user kar sakta hai).
- 5 purane anonymous Supabase test users delete karne hain ya nahi.
- `YOUTUBE_API_KEY` Vercel par kabhi add karni hai ya nahi (abhi "nahi" ka faisla hai).
- `@react-three/fiber` + `drei` (React Bits "Fluid Glass" / "Silk", asli liquid glass, ~50 kB sirf Now Playing par) chahiye ya nahi.
- `ogl` package hatana hai ya nahi.
