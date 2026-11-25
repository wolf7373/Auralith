# Phase 6.5 — Now Playing redesign: Report

**Status:** APPROVED — 2026-11-25 (user manual check pass: laptop Chrome + phone)
**Repo:** wolf7373/Auralith · branch `main` · tag `phase-6.5-done`

## Rounds

| Round | Kya bana | Commit(s) |
|---|---|---|
| 1 | Now Playing page (desktop) aur mobile drawer ka redesign: video/art card, controls, swipeable media card (left = previous, right = next), lyrics panel. | `986b3ac` |
| 2 | Lyrics: LRCLIB candidate pool aur script detection (Devanagari/Urdu vs Latin), lyrics store fixes. Branding Auralith par wapas. | `edc7daa`, `abc3c7a` |
| 3 | Roman (auto-Roman) transliteration aur lyrics header; LRCLIB matching behtar. | `f50ba7a` |
| 4 | Video visibility aur layering: now-playing card + drawer mein video ka z-order aur tokens, modal/toast layers. | `55a40f9`, `b2fd84c` |
| 5 | Safety guard `useYtContainerReady`: agar `#yt-player-container` kabhi baad mein aaye to reposition effect dobara chale. (Pehle yahan root cause "container async banta tha" likha tha — galat: `index.html` mein container static div hai, async create kabhi hota hi nahi. First-play black box ka asli fix round 6 ka poster hai.) | `ca149ee` |
| 6 | First frame tak poster (track art), kaala box nahi. Tests mein jest-dom matchers wapas (`preserveSymlinks` sirf build ke liye). | `44c74fd`, `96af546` |
| 7 | Resolver: poora gaana pehle (duration gate 0.9x–1.3x, film-cut nahi), "no official video" verdict 6h cache sirf asli jawab par, "- Topic" art track official nahi; "Official video nahi mila" note. | `03339dd` |
| 8 | Lyrics vs lamba official video ("Video version" note + "Audio par chalao"); official video ka title gaane ki jagah nahi; drawer slide-up ke saath video; now-playing route idle par preload (video 6.98s → ~0.7s). | `f36f838`, `dfc6313` |
| 9 | Drawer scroll par video drawer ke bahar nahi (clip-path); queue item mein bhi gaane ka title (official video ka nahi); BUGS.md + KNOWN_LIMITATIONS.md. | `59d292e` |

## Final numbers
- **Tests:** 242 passed (18 files). `npx tsc -b`, `npm run lint` (0 warnings), `npm run build` green.
- **State-rule runs:** 0 FAIL — desktop (dock + now-playing: first play, reload before/after play) aur mobile (390×844 drawer: scroll 0 / 120 / 300px, video kabhi drawer ke bahar nahi, audio chalta raha).
- **Protected files:** `src/adapters`, `src/hooks/useRepositionVideo.ts` unchanged.

## User decisions
- **Poora gaana pehle:** official video gaane se chhota (film cut) ho to woh nahi chalta; poora gaana chalta hai aur note dikhta hai.
- **Swipe:** media card par left swipe = previous, right swipe = next.
- **Video-version lyrics chip:** lamba official video chale aur lyrics audio ke timing ki hon to "Video version" note + one-click "Audio par chalao"; apne aap switch nahi (default off).

## Known limitations
Dekho [KNOWN_LIMITATIONS.md](../../KNOWN_LIMITATIONS.md): flaky public search instances, video-version lyrics offset (~12s DARKHAAST), 6s timeout path sirf jsdom mein tested, preview 357 ms chunk stall (cause unknown).

## Post-approval: 6.5.1 Video dekho

Commit `dc82484` (feat: video dekho for film-cut official videos). User decision: default poora gaana, ek click se video, ek click se wapas.

- **Video dekho:** official video sirf length ki wajah se reject ho (film cut, e.g. Ruaan YRF 3:07 vs gaana 4:18) to note "Official video 3:07 ka hai · poora gaana chal raha hai" + **Video dekho**; click se cut chalta hai aur us gaane ke liye yaad rehta hai.
- **Poora gaana:** cut chalte waqt note "Official video (3:07) · gaana chhota hai" + **Poora gaana** — override hatata hai (`resetOverrideToAuto`, permanent audio-only nahi), known verdict + cut dobara cache karta hai (bina naye search ke), poora gaana chalta hai aur note + Video dekho wapas. Lyrics "Audio par chalao" film cut par yahi karta hai. Dock, now-playing aur mobile drawer teeno par.
- **Mobile drawer fix:** video ke upar wale button ka tap drawer band kar deta tha (vaul outside-tap); `Drawer` ab `#yt-player-container` ke andar ke taps ignore karta hai.
- **Override key migration:** override key ab `audio:<id>` (queue track aur playing track dono ke liye ek); purani `id:` key wale overrides ("Use audio only", pasted video) abhi bhi lagte hain, nayi choice purani key hata deti hai.
- **Numbers:** tests 254 passed (20 files); `npx tsc -b`, `npm run lint` (0 warnings), `npm run build` green; `src/adapters`, `src/hooks/useRepositionVideo.ts` unchanged.
- **Browser proof (preview build, Chrome CDP):** dock 1536x770, now-playing, mobile drawer 390x844 (touch) — Ruaan → Video dekho (YRF OPazrdwYAm0, 186s, YT state 1) → Poora gaana (Topic pZNYseeuV3g 258s, note + Video dekho wapas, override `{}`) → reload → Play: poora gaana. Purani `id:yt-pZNYseeuV3g` audio-only key: audio chala, note/button nahi.
