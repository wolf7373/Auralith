# Auralith: aage ka plan, recommendations aur suggestions (2026-12-01)

Ye file isliye hai ki trial khatam hone ke baad bhi pata rahe ki aage kya banana hai aur kis order mein.
Naya session pehle `CLAUDE.md` (rules) aur `PROJECT_CONTEXT.md` (history, §13 = UI v2) padhe, phir ye file.

---

## 1. Abhi kahan hain

- `main`: live app (`auralith-snowy.vercel.app`).
- `recommendations`: Radio, weekly mix, mood chips on Home. WIP, approve nahi hua.
- `redesign`: UI v2 "Aura Monolith". Foundation, Now Playing, Home, Search, Library ban chuke hain, review fixes bhi. WIP, approve nahi hua.

---

## 2. Aage ka plan (is order mein)

### 1. UI v2 pass 2: baaki screens naye look mein
Abhi sirf 5 screens nayi hain. Baaki purane style mein hain:
- Settings (saare sections glass panels, aura switch, Unbounded heading + Hindi line)
- Playlist page (bada cover collage, aura glow, Play/Shuffle Chalk buttons, virtual list)
- Queue aur Lyrics sheets
- Desktop: sidebar aur right panel (video + queue) glass/aura style mein
- Spotify import page, onboarding aur khaali screens

### 2. `recommendations` ko `redesign` ke saath jodna
- Dono branch ye 5 files badalti hain: `FilterChips`, `HomeGreeting`, `HomeTrackCard`, `HomeView`, `PlayAgainRow`. Haath se merge karna padega.
- v2 wala `HomeTrackCard` aur Home order rakho. Uske upar "For you this week", mood chips aur mix rows v2 shelf style (`SHELF_ROW`) mein add karo.
- Recommendations ke tiles ko bhi aura glow do (mix ke pehle gaane ke colour se).

### 3. UI v2 ki chhoti cheezein (code)
- `pulse()` (`src/motion/director.ts`) kahin use nahi ho raha. Ise like button ya track change par "dhadkan" ke liye use karo, warna hata do.
- Main bundle 500 kB se upar hai. gsap ko alag lazy chunk mein daalo, isse app pehli baar jaldi khulega.
- Hindi titles abhi Poppins Bold mein dikhte hain (Unbounded mein Hindi nahi hai). Ek achha Devanagari display font socho, Google Fonts se, koi naya package nahi.
- Kamzor phones ke liye stage halka karo: kam specks ya sirf gradient.

### 4. Release
- Purane phases (9, 7, 6b, 10) close karo.
- Sab approve hone ke baad `redesign` (recommendations ke saath) ko `main` mein merge karo, sirf tumhari "haan" ke baad.
- Phir tags lagao aur live site update.

---

## 3. Suggestions (naye features, pehle tumse poochna)

- **Lyrics v2**: Now Playing par bade Unbounded lines. Abhi wali line aura mein chamke, gsap se smooth scroll.
- **Queue v2**: glass list, drag se order badlo, swipe se hatao, "Undo" toast.
- **Playlist collage cover**: playlist ke pehle 4 gaanon ke covers se 2x2 cover. Library wall par bahut achha lagega.
- **Liquid glass (React Bits "Fluid Glass" / "Silk")**: asli 3D glass lens. Iske liye `@react-three/fiber` + `drei` chahiye (~50 kB, sirf Now Playing par). Abhi approve nahi.
- **Share card**: gaane ka ek image card, cover + aura colours + title, jo WhatsApp/Instagram par share ho.
- **Sleep timer v2**: aura dheere dheere dim ho jaye jab timer khatam hone wala ho.
- **Home time-of-day**: subah / raat ke hisaab se greeting aur aura ka mood.
- **PWA install aur offline banner**: v2 glass look mein.

---

## 4. Aage ka roadmap (release ke baad)

1. **v1.1**: UI v2 pass 2 + recommendations merge + Lyrics v2 + Queue v2.
2. **v1.2**: Recommendations v2: mood mixes ko seekhna tumhari skips aur likes se, "Radio from this artist", weekly mix har somvar naya.
3. **v1.3**: Cloud sync v2: playlists aur likes ka sync zyada devices par, sync status Home par chhota sa.
4. **v1.4**: Social / share: share card, playlist link share.
5. **Baad mein**: desktop app ka feel (PWA window), keyboard shortcuts ki list, themes (aura ke alawa ek "calm" mode).

---

## 5. Tumhare faisle jo baaki hain

- Resonix live site abhi bhi Auralith ka code chala rahi hai. Vercel dashboard se sahi deployment promote karna hai (sirf tum kar sakte ho).
- 5 purane anonymous Supabase test users delete karne hain ya nahi.
- `YOUTUBE_API_KEY` Vercel par kabhi add karni hai ya nahi (abhi nahi ka faisla hai).
- `@react-three/fiber` + `drei` (liquid glass ke liye) chahiye ya nahi.
