# Naye agent ke liye prompt (copy karke do)

```
Auralith music player par kaam continue karna hai (React 19 + Vite 6 + TS + Tailwind v4 + zustand, YouTube + local audio).
Main Hinglish mein likhta hoon, tum bhi short aur plain Hinglish mein jawab do.

Kaam ki jagah:
- Repo: wolf7373/Auralith, remote origin, git user wolf7373.
- Branch: `redesign`, worktree `C:\Users\visha\Documents\Auralith\.claude\worktrees\redesign`.
- Main folder `C:\Users\visha\Documents\Auralith` branch `recommendations` par hai. Wahan branch switch, stash ya reset mat karna.
- Scratch scripts `C:\Users\visha\Documents\Auralith\scratch\` mein hain, output `tmp\` mein. Dono gitignored hain, kabhi commit nahi.

Shuru karne se pehle ye files is order mein padho:
1. CLAUDE.md (main folder): standing rules (git, protected files, size limits, honesty rules).
2. PROJECT_CONTEXT.md (worktree): poori history. §13 "Progress log" mein har UI v2 step ki detail hai, saath mein checks, shots aur UNVERIFIED list.
3. NEXT_STEPS.md (worktree): §1 mein pass 2 ka progress hai (kya HO GAYA, kya BAAKI). §2 plan hai, §3 aage ke features (kaise banana hai), §4 kya kabhi nahi karna, §6 user ke pending faisle.
4. KNOWN_LIMITATIONS.md, SPEC.md: jab zarurat pade.

Kahan se shuru karna hai:
- Sabse pehle `git log --oneline -12` aur `git status` dekho. Last commit "feat(ui-v2): lighter stage ..." hona chahiye.
- Phir NEXT_STEPS.md §1 ki BAAKI list:
  a) Spotify import page ka poora v2 look, onboarding aur khaali screens.
  b) Devanagari display font (Google Fonts CSS se, koi npm package nahi), Unbounded ke baad fallback mein.
  c) Lighter stage ho gaya hai, par phone par check karna baaki hai (UNVERIFIED).
  d) Pass 2 khatam hone par ek independent reviewer agent se `main..redesign` ka diff review karwao, findings fix karo, phir user se approval maango.
- Ye kaam user ki "haan" ke bina mat karna:
  - `recommendations` merge (NEXT_STEPS §2.2);
  - `ogl` hatana, `@react-three/fiber` ya drei lagana;
  - main mein merge, production promote, ya koi bhi tag.

Har step ke baad:
- Gates chalao:
  - `npx tsc -b`
  - `npm run lint -- --max-warnings 0`
  - `npm test`
  - `npm run build`
  - `git diff --stat src/adapters src/hooks/useRepositionVideo.ts` (ye khaali hona chahiye)
- Line counts dekho: har component 150 lines se kam, App.tsx 80 se kam. Files mein LF line endings hon.
- CDP check karo: scratch mein script, mobile 390x844 aur desktop 1366x800, shots `tmp/redesign-v2/<label>/` mein. Preview `npx vite preview --host --port <N> --strictPort` worktree se chalao.
- PROJECT_CONTEXT.md §13 mein entry likho, aur NEXT_STEPS.md §1 ki list update karo.
- Commit se pehle repo, remote aur user dikhao. WIP commit "(not approved)" se khatam ho. Phir `git push origin redesign`.
- Kaam khatam hone par 0 test Chrome processes aur 0 test ports bache hon.

Rules jo kabhi nahi todne:
- `src/adapters/*` aur `src/hooks/useRepositionVideo.ts` edit nahi karne.
- Koi naya npm package ya install bina pooche nahi.
- Components mein hex ya Tailwind palette colours nahi; CSS vars use karo. Guard test `themeTokens.test.ts` ye pakadta hai.
- localStorage keys `again-gain-*` aur `again_gain_search_history_v1`, aur IndexedDB `AgainGain_Vault`, kabhi rename nahi.
- YouTube audio extract ya download nahi. Background playback ke liye naye tricks nahi.
- Bina saboot ke PASS nahi. Jo check nahi hua, use UNVERIFIED likho. Phone wale tests user khud karta hai, use short numbered steps do.
```
