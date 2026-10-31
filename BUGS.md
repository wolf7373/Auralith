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
*(None yet)*

---

## Fixed and Verified
*(None yet)*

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

