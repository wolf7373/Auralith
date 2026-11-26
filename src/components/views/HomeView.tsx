import { usePlayerStore } from '../../stores/playerStore'
import { HomeGreeting } from './HomeGreeting'
import { HomeTiles } from './HomeTiles'
import { PlayAgainRow } from './PlayAgainRow'
import { LocalAudioSection } from './LocalAudioSection'

export function HomeView() {
  const playTrack = usePlayerStore((s) => s.playTrack)

  return (
    <div className="pt-8 pb-12 px-6 max-w-4xl mx-auto space-y-6 select-none">
      <HomeGreeting />
      <HomeTiles />
      <PlayAgainRow />
      <LocalAudioSection onPlayTrack={playTrack} />
    </div>
  )
}
