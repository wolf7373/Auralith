import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { SpotifyLyricsHeader } from '../components/player/SpotifyLyricsHeader'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { usePlayerStore } from '../stores/playerStore'
import { artistSpreadShuffle, getPrimaryArtist } from '../services/playback/artistSpreadShuffle'
import {
  detectLyricsScript,
  resolveEffectiveScriptView,
  cleanMixedScriptLine,
} from '../services/lyrics/scriptDetector'
import { pickBestCandidate } from '../services/lyrics/lrclibClient'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import type { Track } from '../types'

function makeTrack(id: string, artist: string, title = 'Song'): Track {
  return {
    id,
    title: `${title} ${id}`,
    artist,
    duration: 180,
    sourceType: 'youtube',
    youtubeVideoId: `yt_${id}`,
    createdAt: Date.now(),
  }
}

describe('Phase 6.5: Artist-Spread Shuffle & Script Detection Tests', () => {
  beforeEach(() => {
    useQueueStore.getState().clearQueue()
    useSettingsStore.setState({
      swipeDirection: 'normal',
      lyricsScriptDefault: 'auto',
      scriptOverrides: {},
      hasDismissedSwipeHint: false,
    })
  })

  // -------------------------------------------------------------
  // 1. Artist Extraction & Spread Shuffle
  // -------------------------------------------------------------
  it('extracts primary artist by splitting common collaboration delimiters', () => {
    expect(getPrimaryArtist('Arijit Singh feat. Jasleen Royal')).toBe('arijit singh')
    expect(getPrimaryArtist('Karan Aujla & DIVINE')).toBe('karan aujla')
    expect(getPrimaryArtist('Badshah, Neha Kakkar / Tony Kakkar')).toBe('badshah')
    expect(getPrimaryArtist('Navv Inder x Badshah')).toBe('navv inder')
    expect(getPrimaryArtist('Unknown Artist')).toBe('')
    expect(getPrimaryArtist('')).toBe('')
    expect(getPrimaryArtist(null)).toBe('')
  })

  it('artistSpreadShuffle preserves total count and all track IDs', () => {
    const tracks: Track[] = [
      makeTrack('1', 'Arijit Singh'),
      makeTrack('2', 'Arijit Singh'),
      makeTrack('3', 'Pritam'),
      makeTrack('4', 'Pritam'),
      makeTrack('5', 'Diljit Dosanjh'),
    ]
    const shuffled = artistSpreadShuffle(tracks)
    expect(shuffled.length).toBe(tracks.length)
    const originalIds = new Set(tracks.map((t) => t.id))
    const shuffledIds = new Set(shuffled.map((t) => t.id))
    expect(shuffledIds).toEqual(originalIds)
  })

  it('artistSpreadShuffle keeps current track at index 0 when currentTrackId provided', () => {
    const tracks: Track[] = [
      makeTrack('t1', 'Artist A'),
      makeTrack('t2', 'Artist A'),
      makeTrack('t3', 'Artist B'),
      makeTrack('t4', 'Artist C'),
    ]
    const shuffled = artistSpreadShuffle(tracks, { currentTrackId: 't3' })
    expect(shuffled[0]?.id).toBe('t3')
    expect(shuffled.length).toBe(4)
  })

  it('artistSpreadShuffle handles >50% dominant artist without crashing or dropping tracks', () => {
    const dominant: Track[] = []
    for (let i = 0; i < 70; i++) dominant.push(makeTrack(`dom_${i}`, 'Dominant Artist'))
    for (let i = 0; i < 30; i++) dominant.push(makeTrack(`other_${i}`, 'Minority Artist'))

    expect(() => {
      const res = artistSpreadShuffle(dominant)
      expect(res.length).toBe(100)
    }).not.toThrow()
  })

  it('artistSpreadShuffle distributes unknown artists without clustering or error', () => {
    const tracks: Track[] = [
      makeTrack('u1', 'Unknown Artist'),
      makeTrack('k1', 'Known Artist A'),
      makeTrack('u2', ''),
      makeTrack('k2', 'Known Artist A'),
      makeTrack('u3', 'Unknown'),
    ]
    const res = artistSpreadShuffle(tracks)
    expect(res.length).toBe(5)
  })

  // -------------------------------------------------------------
  // 2. QueueStore Shuffle Lifecycle & Persistence
  // -------------------------------------------------------------
  it('shufflePlay applies artistSpreadShuffle and marks first track as played in cycle', () => {
    const tracks = [
      makeTrack('q1', 'Artist 1'),
      makeTrack('q2', 'Artist 2'),
      makeTrack('q3', 'Artist 3'),
    ]
    useQueueStore.getState().shufflePlay(tracks)
    const state = useQueueStore.getState()
    expect(state.shuffle).toBe(true)
    expect(state.queue.length).toBe(3)
    expect(state.originalQueue).toEqual(tracks)
    expect(state.currentIndex).toBe(0)
    expect(state.shuffleCyclePlayedIds).toContain(state.queue[0]?.id)
  })

  it('toggleShuffle preserves current track at 0 and restores original order on OFF', () => {
    const original = [
      makeTrack('a', 'Artist 1'),
      makeTrack('b', 'Artist 2'),
      makeTrack('c', 'Artist 3'),
      makeTrack('d', 'Artist 4'),
    ]
    useQueueStore.getState().setQueue(original, 1) // currently on track 'b'

    // Turn Shuffle ON
    useQueueStore.getState().toggleShuffle()
    const onState = useQueueStore.getState()
    expect(onState.shuffle).toBe(true)
    expect(onState.currentIndex).toBe(0)
    expect(onState.queue[0]?.id).toBe('b') // current track stays at 0
    expect(onState.originalQueue.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])

    // Turn Shuffle OFF
    useQueueStore.getState().toggleShuffle()
    const offState = useQueueStore.getState()
    expect(offState.shuffle).toBe(false)
    expect(offState.queue.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(offState.currentIndex).toBe(1) // restores index of track 'b'
  })

  it('repeat-all in shuffle mode triggers reshuffle with first track != previous cycle last track', () => {
    const tracks = [
      makeTrack('s1', 'Artist 1'),
      makeTrack('s2', 'Artist 2'),
      makeTrack('s3', 'Artist 3'),
    ]
    useQueueStore.getState().setQueue(tracks, 2)
    useQueueStore.getState().setShuffle(true)
    useQueueStore.getState().setRepeatMode('all')

    const lastTrackId = useQueueStore.getState().queue[2]?.id
    const nextTrack = useQueueStore.getState().next(true)
    expect(nextTrack).not.toBeNull()
    const newQueue = useQueueStore.getState().queue
    expect(newQueue.length).toBe(3)
    if (newQueue.length > 1) {
      expect(newQueue[0]?.id).not.toBe(lastTrackId)
    }
  })

  // -------------------------------------------------------------
  // 3. Script Detection Across 9 Language Scripts
  // -------------------------------------------------------------
  it('accurately detects Devanagari script and defaults to original', () => {
    const text = 'हम तेरे बिन अब रह नहीं सकते\nतेरे बिना क्या वजूद मेरा'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('devanagari')
    expect(res.defaultDisplay).toBe('original')
    expect(res.canTransliterate).toBe(true)
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('original')
  })

  it('accurately detects Gurmukhi script and defaults to roman', () => {
    const text = 'ਤੂੰ ਹੌਲੀ ਹੌਲੀ ਤੁਰਦੀ ਏਂ\nਮੇਰੇ ਦਿਲ ਵਿਚ ਵੱਸਦੀ ਏਂ'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('gurmukhi')
    expect(res.defaultDisplay).toBe('roman')
    expect(res.canTransliterate).toBe(true)
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects Shahmukhi/Urdu, marks cannot transliterate, defaults to original', () => {
    const text = 'مولا میرے مولا میرے\nآنکھیں تیری اتنی حسیں'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('shahmukhi')
    expect(res.defaultDisplay).toBe('original')
    expect(res.canTransliterate).toBe(false)
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('original')
  })

  it('accurately detects Telugu script and defaults to roman', () => {
    const text = 'రాధిమా రాధిమా నా ప్రాణమా'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('telugu')
    expect(res.defaultDisplay).toBe('roman')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects Tamil script and defaults to roman', () => {
    const text = 'கல்யாணி ராகத்தில் பாடும் காற்றில்'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('tamil')
    expect(res.defaultDisplay).toBe('roman')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects Bengali script and defaults to roman', () => {
    const text = 'তুমি রবে নীরবে হৃদয়ে মম'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('bengali')
    expect(res.defaultDisplay).toBe('roman')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects Kannada script and defaults to roman', () => {
    const text = 'ನೀನೆ ರಾಜಕುಮಾರ ನಗುಮೊಗದ ರಾಜಕುಮಾರ'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('kannada')
    expect(res.defaultDisplay).toBe('roman')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects Malayalam script and defaults to roman', () => {
    const text = 'മലരേ നിന്നേ കാണാതിരുന്നാൽ'
    const res = detectLyricsScript(text)
    expect(res.script).toBe('malayalam')
    expect(res.defaultDisplay).toBe('roman')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('roman')
  })

  it('accurately detects pure Latin text and defaults to original', () => {
    const text = "Je tu aakhein taan ban jaan main taara"
    const res = detectLyricsScript(text)
    expect(res.script).toBe('latin')
    expect(res.defaultDisplay).toBe('original')
    expect(resolveEffectiveScriptView(res.script, 'auto')).toBe('original')
  })

  // -------------------------------------------------------------
  // 4. Per-Language Overrides & Settings
  // -------------------------------------------------------------
  it('honors per-language user override over auto default', () => {
    // Gurmukhi auto is 'roman', but user overrides Gurmukhi to 'original'
    const overrides = { gurmukhi: 'original' as const }
    const effective = resolveEffectiveScriptView('gurmukhi', 'auto', overrides)
    expect(effective).toBe('original')
  })

  it('honors global lyricsScriptDefault setting when set to original or roman', () => {
    expect(resolveEffectiveScriptView('gurmukhi', 'original')).toBe('original')
    expect(resolveEffectiveScriptView('devanagari', 'roman')).toBe('roman')
  })

  it('manages swipe direction and swipe hint dismissal in settingsStore', () => {
    expect(useSettingsStore.getState().swipeDirection).toBe('normal')
    useSettingsStore.getState().setSwipeDirection('reversed')
    expect(useSettingsStore.getState().swipeDirection).toBe('reversed')

    expect(useSettingsStore.getState().hasDismissedSwipeHint).toBe(false)
    useSettingsStore.getState().setDismissedSwipeHint(true)
    expect(useSettingsStore.getState().hasDismissedSwipeHint).toBe(true)
  })

  // -------------------------------------------------------------
  // 5. Title Gate & Latin Preference & Mixed Script Cleaning
  // -------------------------------------------------------------
  it('cleanMixedScriptLine cleans word-internal Latin typos in Devanagari lines while preserving standalone Latin words', () => {
    // Exact requested fixture:
    const lineWithTypo = 'मौला मेरे, मौला मेरे, मौला मेरे, मौla मेरे'
    expect(cleanMixedScriptLine(lineWithTypo)).toBe('मौला मेरे, मौला मेरे, मौला मेरे, मौला मेरे')

    // Preserves standalone Latin words and numbers
    const lineWithFt = 'मौला मेरे मौla मेरे ft. Roopkumar Rathod 2007'
    expect(cleanMixedScriptLine(lineWithFt)).toBe('मौला मेरे मौला मेरे ft. Roopkumar Rathod 2007')
  })

  it('pickBestCandidate matches misspelled or variant titles via normalized spelling and fuzzy Levenshtein <= 1', () => {
    const candidates = [
      {
        id: 38194711,
        trackName: 'Radhimaa',
        artistName: 'Sai Abhyankkar',
        duration: 260,
        syncedLyrics: '[00:10.00] Radhimaa na praanamaa',
      },
    ]

    // Title spelled with double 'm' (Radhimma) matches Radhimaa via normalized spelling
    const resTypo = pickBestCandidate(candidates, 260, 'Radhimma', 'Sai Abhyankkar')
    expect(resTypo.candidate?.id).toBe(38194711)

    // Title with single 'a' (Radhima) matches Radhimaa
    const resSingleA = pickBestCandidate(candidates, 260, 'Radhima', 'Sai Abhyankkar')
    expect(resSingleA.candidate?.id).toBe(38194711)
  })

  it('transliterates South Indic scripts (Telugu, Tamil, Malayalam, Kannada) with high-fidelity Hinglish rules and zero Indic characters', async () => {
    const { transliterateToRoman } = await import('../services/lyrics')

    // 1. TELUGU (6 golden lines)
    const teluguLines = [
      { input: 'నీకు నాకు మధ్య దూరం ఉండదు', check: 'undadu' },
      { input: 'చిన్న చిన్న తుంటరి చేష్టలు', check: 'thuntari' },
      { input: 'చందమామ రావే జాబిల్లి రావే', check: 'chandamaama' },
      { input: 'మదిలోన దాచిన అందమైన ప్రేమ', check: 'andamaina' },
      { input: 'రంగేళి హోలీ పండుగ వేళ', check: 'ranggeli' },
      { input: 'సంపంగి పూల పరిమళం వీచే', check: 'sampanggi' },
    ]
    for (const { input, check } of teluguLines) {
      const rom = transliterateToRoman(input)
      expect(rom.toLowerCase()).toContain(check)
      expect(/[\u0C00-\u0C7F]/.test(rom)).toBe(false)
    }

    // 2. TAMIL (6 golden lines)
    const tamilLines = [
      { input: 'நெஞ்சை பூப்போல மாற்ற வந்தாயே', check: 'nenjai pooppola maatra' },
      { input: 'காற்றினிலே வரும் கீதம் என் நெஞ்சம்', check: 'kaatrinile' },
      { input: 'அழகிய தமிழ் மகள் இவள்', check: 'thamizh' },
      { input: 'வெற்றி நடை போட்டு வா தமிழா', check: 'vetri' },
      { input: 'கண்ணில் ஒரு மின்னல் வந்தது', check: 'minnal' },
      { input: 'மழை துளிகள் சிந்தும் மாலை வேளை', check: 'mazhai' },
    ]
    for (const { input, check } of tamilLines) {
      const rom = transliterateToRoman(input)
      expect(rom.toLowerCase()).toContain(check)
      expect(/[\u0B80-\u0BFF]/.test(rom)).toBe(false)
    }

    // 3. MALAYALAM (6 golden lines)
    const malayalamLines = [
      { input: 'ആലോലം താലോലം ആട്ടിവരും കാറ്റേ', check: 'aalolam thaalolam aativarum' },
      { input: 'ഒരു രാത്തിങ്കൾ പോൽ മநோഹരം', check: 'raaththingkal' },
      { input: 'എൻ കണ്ണിൽ നിൻ കനവുകൾ മാത്രം', check: 'kannil' },
      { input: 'മിഴികളിൽ പൂവിടും പ്രണയകാലം', check: 'mizhikalil' },
      { input: 'മഴവില്ലിൻ അഴകുള്ളൊരു ഗാനം', check: 'mazhavillin' },
      { input: 'പൊൻവെയിൽ വീശും പുലർകാലം', check: 'ponveyil' },
    ]
    for (const { input, check } of malayalamLines) {
      const rom = transliterateToRoman(input)
      expect(rom.toLowerCase()).toContain(check)
      expect(/[\u0D00-\u0D7F]/.test(rom)).toBe(false)
    }

    // 4. KANNADA (6 golden lines)
    const kannadaLines = [
      { input: 'ನೀನೆ ನನ್ನ ಸುಂದರ ಕನಸು', check: 'sundara' },
      { input: 'ತುಂಟ ಹುಡುಗಿಯ ಚೆಂದದ ಮಾತು', check: 'tunta' },
      { input: 'ಚಂದಿರನ ಬೆಳಕಲ್ಲಿ ನೂರು ಆಸೆ', check: 'chandirana' },
      { input: 'ಮನಸಾರೆ ಹಾಡುವ ಪ್ರೇಮಗೀತೆ', check: 'manasaare' },
      { input: 'ಕನ್ನಡ ನಾಡಿನ ಸಿರಿಗನ್ನಡಂ ಗೆಲ್ಗೆ', check: 'sirigannadam' },
      { input: 'ಸಂಪಿಗೆ ಹೂವಿನ ಸವಿಗಂಧ ಚೆಲ್ಲಿ', check: 'sampige' },
    ]
    for (const { input, check } of kannadaLines) {
      const rom = transliterateToRoman(input)
      expect(rom.toLowerCase()).toContain(check)
      expect(/[\u0C80-\u0CFF]/.test(rom)).toBe(false)
    }
  })

  it('pickBestCandidate enforces wrong-song guard: rejects mismatched candidate when artist and duration do not match', () => {
    // Tamil Radhimaa track (~263s, Sai Abhyankkar) vs Telugu Radhimaa candidate (210s, Anurag Kulkarni)
    const candidates = [
      {
        id: 999111,
        trackName: 'Radhimaa',
        artistName: 'Anurag Kulkarni', // Telugu artist, not matching Sai Abhyankkar
        duration: 210, // diff = 53s > 5s
        syncedLyrics: '[00:10.00] Telugu lyrics line',
      },
      {
        id: 38194711,
        trackName: 'Radhimaa',
        artistName: 'Sai Abhyankkar', // Matching artist
        duration: 262, // diff = 1s <= 2s -> exact
        syncedLyrics: '[00:10.00] யாலி யாலி ஜூம்',
      },
    ]

    // Correct candidate with matching artist is chosen
    const res = pickBestCandidate(candidates, 263, 'Radhimaa', 'Sai Abhyankkar', true)
    expect(res.candidate?.id).toBe(38194711)
    expect(res.candidate?.artistName).toBe('Sai Abhyankkar')
    expect(res.grade).toBe('exact')

    // If only the mismatched Telugu candidate is available with duration diff > 5s and no artist match, reject it:
    const onlyMismatched = [candidates[0]!]
    const resRejected = pickBestCandidate(onlyMismatched, 263, 'Radhimaa', 'Sai Abhyankkar', true)
    expect(resRejected.candidate).toBeNull()
  })

  it('identifies duration diff > 8s for approximate chip display in UI', () => {
    const candidates = [
      {
        id: 38880008,
        trackName: 'Radhimaa - From "Think Indie"',
        artistName: 'Sai Abhyankkar',
        duration: 347, // diff = 84s > 8s
        syncedLyrics: '[00:10.00] யாலி யாலி ஜூம்',
      },
    ]

    const res = pickBestCandidate(candidates, 263, 'Radhimaa', 'Sai Abhyankkar', true)
    expect(res.candidate?.id).toBe(38880008)
    expect(res.durationDiff).toBe(84)
    expect(res.durationDiff > 8).toBe(true)
  })

  it('pickBestCandidate enforces strict title gate and rejects unrelated songs', () => {
    const candidates = [
      {
        id: 999,
        trackName: 'Je Tu Aakhein Taan Ban Jaan Main Taara',
        artistName: 'Karan Aujla',
        duration: 214,
        syncedLyrics: '[00:10.00] Je tu aakhein taan ban jaan main taara',
      },
      {
        id: 18737604,
        trackName: "Admirin' You",
        artistName: 'Karan Aujla',
        duration: 214,
        syncedLyrics: '[00:10.00] ਕਦੇ ਮਿਲ਼ ਕੇ ਬੈਠੋ / ਗੱਲ ਕਰੀਏ ਪਿਆਰ ਦੀ',
      },
    ]

    const result = pickBestCandidate(candidates, 214, "Admirin' You", 'Karan Aujla')
    expect(result.candidate?.id).toBe(18737604)
    expect(result.candidate?.trackName).toBe("Admirin' You")
  })

  it('pickBestCandidate prefers synced Latin candidate over Shahmukhi/mixed', () => {
    const candidates = [
      {
        id: 14,
        trackName: 'Maula Mere Maula',
        artistName: 'Roopkumar Rathod',
        duration: 364,
        syncedLyrics: '[00:10.00] مولا मेरे मौला मेरे',
      },
      {
        id: 11,
        trackName: 'Maula Mere Maula',
        artistName: 'Roopkumar Rathod',
        duration: 364,
        syncedLyrics: '[00:10.00] Maula mere, Maula mere',
      },
    ]

    const result = pickBestCandidate(candidates, 364, 'Maula Mere Maula', 'Roopkumar Rathod')
    expect(result.candidate?.id).toBe(11)
  })

  it('SpotifyLyricsHeader renders auto-Roman and Approximate chips when active and hides them otherwise', () => {
    const { unmount } = render(
      <SpotifyLyricsHeader
        hasNonLatin={true}
        scriptPreference="roman"
        isAutoRoman={true}
        isApproximate={true}
        durationDiff={15}
        onToggleScript={() => {}}
        onToggleSync={() => {}}
        onOpenFind={() => {}}
      />
    )

    expect(screen.getByText('auto-Roman')).toBeInTheDocument()
    expect(screen.getByText('Approximate')).toBeInTheDocument()
    unmount()

    // When isAutoRoman is false (pure Latin LRCLIB lyrics) and exact duration diff <= 8
    render(
      <SpotifyLyricsHeader
        hasNonLatin={false}
        scriptPreference="roman"
        isAutoRoman={false}
        isApproximate={false}
        durationDiff={2}
        onToggleScript={() => {}}
        onToggleSync={() => {}}
        onOpenFind={() => {}}
      />
    )

    expect(screen.queryByText('auto-Roman')).toBeNull()
    expect(screen.queryByText('Approximate')).toBeNull()
  })

  it('VideoPositionController moves a late-appended #yt-player-container onto the anchor (round 5 regression)', async () => {
    expect(document.getElementById('yt-player-container')).toBeNull()
    const anchor = document.createElement('div')
    anchor.id = 'video-dock-anchor'
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({
      top: 40, left: 900, width: 315, height: 177, bottom: 217, right: 1215, x: 900, y: 40, toJSON: () => {},
    })
    document.body.appendChild(anchor)
    usePlayerStore.setState({ currentTrack: makeTrack('late1', 'Arijit Singh') })

    // Track is already current, container does not exist yet (YouTubeAdapter creates it after iframe_api loads).
    const { unmount } = render(<VideoPositionController isVideoMode={true} />)
    const container = document.createElement('div')
    container.id = 'yt-player-container'
    document.body.appendChild(container)

    await waitFor(() => expect(container.style.opacity).toBe('1'))
    expect(container.style.zIndex).toBe('30')
    expect(container.style.top).toBe('40px')
    expect(container.style.left).toBe('900px')
    expect(container.style.width).toBe('315px')
    expect(container.style.height).toBe('177px')

    unmount()
    container.remove()
    anchor.remove()
    usePlayerStore.setState({ currentTrack: null })
  })
})
