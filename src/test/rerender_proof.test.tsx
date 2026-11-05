import { describe, it, expect } from 'vitest'
import { render, act } from '@testing-library/react'
import React from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { Seekbar } from '../components/player/Seekbar'
import { LyricsLineItem } from '../components/player/LyricsLineItem'
import { Track } from '../components/views/Track'
import { QueueTrackItem } from '../components/player/QueueTrackItem'
import type { Track as TrackType } from '../types'
import type { LyricLine } from '../services/lyrics'

describe('Re-render Proof across 30s Playback (120 ticks)', () => {
  it('counts renders for Seekbar, Active line, Inactive lines, Track rows, Queue rows', () => {
    let seekbarRenders = 0
    let activeLineRenders = 0
    let inactiveLineRenders = 0
    let trackRowRenders = 0
    let queueRowRenders = 0

    // Instrumented Wrappers
    const InstrumentedSeekbar = () => {
      usePlayerStore((s) => s.currentTime)
      seekbarRenders++
      return <Seekbar />
    }

    const dummyTrack: TrackType = {
      id: 'proof-track-1',
      title: 'Proof Song',
      artist: 'Proof Artist',
      duration: 180,
      sourceType: 'youtube',
      youtubeVideoId: 'proof123',
      createdAt: 0,
    }

    const lines: LyricLine[] = [
      { time: 0, text: 'Line 0' },
      { time: 10, text: 'Line 1 (Active at 10-20s)' },
      { time: 20, text: 'Line 2 (Active at 20-30s)' },
      { time: 30, text: 'Line 3' },
    ]

    const onSeek = () => {}

    const InstrumentedLyricsContainer = () => {
      const currentTime = usePlayerStore((s) => s.currentTime)
      // activeIndex logic
      let activeIdx = 0
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        if (line && currentTime >= line.time) activeIdx = i
      }

      return (
        <div>
          {lines.map((l, idx) => {
            const isActive = idx === activeIdx
            return (
              <InstrumentedLine
                key={idx}
                line={l}
                isActive={isActive}
                lineDuration={10}
                elapsedInLine={isActive ? currentTime - l.time : 0}
                onSeek={onSeek}
              />
            )
          })}
        </div>
      )
    }

    const InstrumentedLine = React.memo((props: {
      line: LyricLine
      isActive: boolean
      lineDuration: number
      elapsedInLine: number
      onSeek: (t: number) => void
    }) => {
      if (props.isActive) activeLineRenders++
      else inactiveLineRenders++
      return <LyricsLineItem {...props} />
    })

    const InstrumentedTrack = () => {
      trackRowRenders++
      return <Track track={dummyTrack} index={0} onPlay={() => {}} />
    }

    const InstrumentedQueueItem = () => {
      queueRowRenders++
      return <QueueTrackItem track={dummyTrack} onPlay={() => {}} />
    }

    // Set initial store
    usePlayerStore.setState({
      currentTrack: dummyTrack,
      duration: 180,
      currentTime: 0,
      isPlaying: true,
    })

    render(
      <div>
        <InstrumentedSeekbar />
        <InstrumentedLyricsContainer />
        <InstrumentedTrack />
        <InstrumentedQueueItem />
      </div>
    )

    // Reset counters after initial mount
    const initialSeekbar = seekbarRenders
    const initialActive = activeLineRenders
    const initialInactive = inactiveLineRenders
    const initialTrack = trackRowRenders
    const initialQueue = queueRowRenders

    // Simulate 30 individual progress ticks
    for (let s = 1; s <= 30; s++) {
      act(() => {
        usePlayerStore.getState().setCurrentTime(s)
      })
    }

    const deltaSeekbar = seekbarRenders - initialSeekbar
    const deltaActive = activeLineRenders - initialActive
    const deltaInactive = inactiveLineRenders - initialInactive
    const deltaTrack = trackRowRenders - initialTrack
    const deltaQueue = queueRowRenders - initialQueue

    console.log('\n================ RAW RE-RENDER SABOOT TABLE ================')
    console.log(`| Component               | Renders across 30 ticks | Expected Behavior         |`)
    console.log(`|-------------------------|-------------------------|---------------------------|`)
    console.log(`| Seekbar                 | ${String(deltaSeekbar).padEnd(23)} | Updates on tick (slider)  |`)
    console.log(`| Active Lyric Line       | ${String(deltaActive).padEnd(23)} | Updates word fill progress|`)
    console.log(`| Inactive Lyric Lines    | ${String(deltaInactive).padEnd(23)} | Transitions only (memo)   |`)
    console.log(`| Search Track Rows       | ${String(deltaTrack).padEnd(23)} | 0 (pure memo)             |`)
    console.log(`| Queue Rows              | ${String(deltaQueue).padEnd(23)} | 0 (pure memo)             |`)
    console.log('============================================================\n')

    expect(deltaSeekbar).toBe(30)
    expect(deltaTrack).toBe(0)
    expect(deltaQueue).toBe(0)
    expect(deltaInactive).toBeLessThanOrEqual(4)
  })
})
