# KNOWN_LIMITATIONS.md — Known Limitations (Phase 6.5, Phase 7, Phase 9)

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

## 5. YouTube stops on screen lock in Chrome mobile (Phase 9)
- **Kya hai:** In Android Chrome, the browser pauses the YouTube iframe as soon as the page goes hidden (screen lock or app switch). The app sends no pause: the phone log shows `YT state 2` about 0.24 s after `visibilitychange` → hidden, with no `pauseVideo()` call from app code. Local audio is not affected.
- **Device test (2026-11-29, user's phone, Android 10, Chrome 158 UA, debug page over LAN http):**
  - Chrome, local tone through Auralith's own `playTrack` (same path as a Library MP3): **kept playing** while locked (hidden 12 s → 37 s, no pause).
  - Chrome, YouTube: **stopped** on lock (see above).
  - Brave, YouTube: **kept playing** while locked (hidden for about 90 s, `yt=1` throughout).
  - Chrome, Vercel https link (normal tab), own Library MP3: **kept playing** on lock (user report; no log captured from that run).
- **Asar:** On Chrome mobile, YouTube songs pause when the screen locks. The app shows a one-time note on mobile Chrome/Safari when a YouTube track plays (`BackgroundPlaybackNote`).
- **Workaround:** For YouTube in the background, use Brave (or Firefox) on the phone. Local files play in the background in Chrome too.
- **Chrome workaround (user test, 2026-11-29, no log captured):** Chrome ⋮ menu → "Desktop site" on. Going to the background still pauses the song once, but pressing ▶ in the media notification resumes it, and it then keeps playing on screen lock. Without Desktop site, ▶ on the lock screen did not help. The installed app (home-screen PWA) also stopped, both in the background and on lock. The in-app note now gives this tip.
- **Keep-alive (user decision, 2026-11-29):** the user asked for it after seeing the results above, so the earlier Phase 9 rule is overridden. `useBackgroundKeepAlive` runs a near-silent looping `<audio>` anchor plus a screen wake lock while music plays. If a YouTube song stops while the page is hidden and the user did not pause it, the hook sends `play()` again (max 3 tries per hidden spell, then it gives up and stops the anchor). Local audio is never auto-resumed (an OS pause such as headphones unplugged or a call must stick). The anchor and wake lock stop on pause, end of queue, error and idle. Caveat: Vynora already uses the same tricks, and its YouTube songs still stop on lock in Chrome; only its direct-URL tracks keep playing (e.g. Kesariya). **UNVERIFIED on the phone** whether this helps in Chrome, with or without Desktop site.
- **UNVERIFIED:** Lock-screen MediaSession controls on the https link; iPhone/Safari; Firefox mobile in this round.
- **Root cause (source read, 2026-11-30):** Chromium's `WebMediaPlayerImpl::ShouldPausePlaybackWhenHidden` (third_party/blink/renderer/platform/media/web_media_player_impl.cc) pauses any media element that has a video track when the page is hidden on Android; only audio-only media and Picture-in-Picture video are exempt. The YouTube iframe player is a video element, so no app code can keep it playing. Brave plays because, with its background-play setting on, it adds the Chromium switch `--disable-background-media-suspend` (brave-core `browser/brave_browser_main_parts.cc`). Options weighed with the user: Chrome command-line flag via adb (per phone, not for all users), fullscreen + Home → PiP (background only, not lock), audio-only YouTube streams (against the no-extraction rule and YouTube terms). **User decision (2026-11-30):** leave it as is for now.
- **Frozen notification fix (commit fa2fc7b):** a YouTube song frozen while hidden (status "playing", time not moving for 6 s) is marked paused, so the notification no longer shows "playing" with a dead button. **UNVERIFIED on the phone.**

## 6. Cloud sync has no login: the device is the identity (Phase 7)
- **Kya hai:** There are no accounts. Each device signs in to Supabase as an anonymous user (its refresh token is in localStorage, key `auralith-sync-session-v1`). Devices share a library only after one shows an `XXXX-XXXX` code and the other enters it. An unpaired device sees nothing of another group (RLS, `supabase/tests/rls_check.sql`, 24/24 on the live project).
- **Synced:** playlists (with their song lists) and liked songs. **Not synced:** what is playing now, queue, history, play counts, local file audio (only the names).
- **Asar:** If one device's browser data is cleared, that device leaves the group; pair it again from a device that is still paired, and the library comes back. If every paired device's browser data is cleared, the synced copy cannot be reached any more (no login to recover it). The last device to leave deletes the group and its data from the server.
- **User decision (2026-11-29):** keep code pairing for now; email login (magic link) may come later.
- **Also:** requests take about 0.3–1.8 s (Supabase region Seoul); a request that hangs is dropped after 15 s and the pill shows Offline.
- **Also (review round, 2026-11-29):** two tabs of Auralith on one device sync on their own and may push the same edit twice (harmless: newer time wins, but it is extra traffic). If the browser's storage is full, the sync state stays in memory only and the next load pulls again from the last saved point. One item over ~3.5 KB (a very long name) stays on this device only and is not synced. A group holds at most 20000 items. If this device's sign-in can no longer be refreshed, sync turns off with the message "Is device ka sync link toot gaya..." and the library stays; pair again with a new code.

## 7. 3D Studio: Live FFT is opt-in, YouTube is Beat Simulation (Phase 8)
- **Kya hai:** The YouTube iframe gives no audio data, so on YouTube songs the Studio shows a simulated beat and the badge says "Beat Simulation" (SPEC Known Limit 1). A real spectrum ("Live FFT") is possible only for local files.
- **Opt-in (review finding, 2026-11-30):** Live FFT is off by default ("Live FFT (local files, beta)" checkbox in the Studio). Once it is turned on and a local file plays, the local `<audio>` element plays through a Web Audio AnalyserNode for the rest of the session; the browser does not allow undoing that. If a phone browser stops the AudioContext on lock, that local song could go silent. The app asks the context to resume while the song plays and logs a refusal (`[studio] AudioContext resume refused`), and the badge falls back to "Beat Simulation" when the context is not running. **Phone (user report, 2026-11-30, Android, Vercel link, no log captured):** local song kept playing in the background and on lock after the Studio test (steps had Live FFT on). **Still UNVERIFIED:** lock-screen ▶ after that; Studio FPS/heat on the phone; iPhone/Safari.
- **Constraint:** after Live FFT is wired, a local track from another site's URL without CORS would play silent. Today every local track is a file from the vault (blob), so this cannot happen; any future "play from URL" feature must keep that in mind.
- **Also:** the Studio chunk (three.js) is ~540 kB (~138 kB gzip) and loads only when the Studio opens. FPS figures so far are from headless Chrome on the laptop (SwiftShader); phone FPS, heat and battery are **UNVERIFIED**.
- **Navigation (user decision, 2026-11-30):** the Studio is hidden from the sidebar and the mobile nav (commit 92df8e5). The code stays and `#/studio` still opens it. The service worker still precaches its chunk.

## 8. Crossfade: local songs only, off by default (Phase 6b)
- **Kya hai:** Settings → Playback Behavior → "Crossfade (sirf local files)": Off / 3s / 6s / 9s / 12s, **Off by default**. When a local song reaches its last N seconds and the next song in the queue is also local, the next song starts on a second `<audio>` element and the two fade with an equal-power curve.
- **No crossfade (hard switch at the real end, as before):** YouTube songs, before or after (SPEC A10, REG-06: the YouTube adapter has no crossfade at all); repeat-one; sleep timer "end of track"; songs shorter than 2× the fade; the wrap to a new shuffle cycle on repeat-all (that next song is random, so it cannot be known ahead).
- **During a fade:** pause, seek, a manual skip or a new song stop the old song at once. Volume and mute apply to both songs. The queue, the Now Playing title and the notification switch to the next song when the fade starts.
- **Live FFT (Studio):** both elements are wired to the analyser, so the spectrum follows the song across a crossfade.
- **Laptop evidence (2026-11-30, preview build, muted headless Chrome, `scratch/phase6b/crossfade-check.mjs`):** 6 s fade overlapped from 14.2 s to 20.0 s of a 20 s song, power error ≤ 0.001; Off → no overlap; repeat-one → looped, next song never started; pause mid-fade → old song released, ▶ played only the new one at full volume; hidden tab (another tab active) → the fade still completed.
- **iPhone/iPad (Safari):** `audio.volume` is read-only there, so a fade is impossible. The app checks this once and then never crossfades (hard switch as before); Settings shows a one-line note.
- **Second element refused:** if the browser refuses to start the second `<audio>` element (WebKit can unlock audio per element), the next song switches on the first element without a fade (console warns `[crossfade] ...`). The old song then stops a few seconds early, at the fade start.
- **Review fixes (2026-11-30):** during the hand-off (vault file lookup) the old song's time, pause and errors no longer reach the next song; a seek while the next song loads keeps its start; mute/volume during a normal load are read after the load; an old song already over gives no slow fade-in from silence.
- **Offline auto-advance (older bug, fixed here):** offline, a natural end now starts the next local song through the player like online does, so a vault song (file in IndexedDB) gets its file loaded first instead of failing with "file expired".
- **Same as before (not changed):** a pause pressed in the short gap while the next song's file is looked up is overridden when it starts, just like a normal song change; a vault song missing from IndexedDB shows the old "missing from vault" error.
- **UNVERIFIED:** the phone (Android Chrome/Brave, screen lock during a fade, the notification); iPhone/Safari behaviour above (only the read-only volume rule is known; not tested on a device).

