# KNOWN_LIMITATIONS.md — Known Limitations (Phase 6.5)

These are limitations we know about and have not fixed. They are not bugs with a known fix; fixed bugs are in `BUGS.md`.

## 1. Public search instances are flaky
- **Kya hai:** Search, and the official-video lookup that depends on it, goes through public Piped/Invidious instances (`src/services/search/instances.ts`). In the Phase 6.5 runs only **2 of 14** instances answered. The rest timed out or returned errors.
- **Asar:** Sometimes a search shows "Failed to fetch from instances". Retry usually works (round 9: the DARKHAAST proof needed retries). A failed or empty lookup does not cache a "no official video" verdict (BUG-026), so the next play looks the video up again.
- **Workaround:** Retry, or paste a link directly. Long-term: a self-hosted instance, or a larger Data API quota (BUG-023).

## 2. Video-version lyrics offset (~12s, DARKHAAST)
- **Kya hai:** An official video can have an intro or outro that the audio lacks (DARKHAAST: video 432s, audio 375s). The audio's synced LRCLIB lyrics are then off by about 12s against the video.
- **Asar:** If LRCLIB has no candidate timed for the video (±8s), the lyrics header shows "Video version" with "Audio par chalao" (BUG-030). With the video playing, the timing stays off. Auto-switch to audio is off by default.
- **Workaround:** Press "Audio par chalao" (the full-length audio and lyrics line up).

## 3. The 6s timeout path is tested only in jsdom
- **Kya hai:** `playerStore` wraps the search and `resolveOfficialVideo` in a 6000 ms `withTimeout`. On timeout the full audio plays and the "Official video nahi mila" chip shows.
- **Asar:** This path is covered only in jsdom tests (`src/test/noOfficialVideoChip.test.tsx`). In a real browser the resolver never took longer than 6s, so the timeout has not been seen end to end. **UNVERIFIED in browser.**

## 4. Preview build: 357 ms chunk stall, cause unknown
- **Kya hai:** In one preview-build (`vite preview`) run, one JS chunk stalled for about 357 ms while loading.
- **Asar:** Loading was delayed by that much in that run. **Cause unknown / UNVERIFIED** (not investigated further).
