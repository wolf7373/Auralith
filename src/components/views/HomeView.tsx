import { usePlayerStore } from '../../stores/playerStore'
import { AlertCircle } from '../ui'
import { HomeGreeting } from './HomeGreeting'
import { HomeTiles } from './HomeTiles'
import { PlayAgainRow } from './PlayAgainRow'
import { QuickPlaySection } from './QuickPlaySection'

export function HomeView() {
  const playTrack = usePlayerStore((s) => s.playTrack)
  const playerError = usePlayerStore((s) => s.errorMessage)

  return (
    <div className="pt-8 pb-12 px-6 max-w-4xl mx-auto space-y-6 select-none">
      {/* Alert banner for background playback */}
      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-amber-200 text-xs">
        <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Note:</strong> Chrome/Safari par screen lock hone par YouTube gaana ruk sakta hai. Background playback ke liye Firefox/Brave ya local audio use karo.
        </p>
      </div>

      <HomeGreeting />
      <HomeTiles />
      <PlayAgainRow />
      <QuickPlaySection onPlayTrack={playTrack} playerError={playerError} />
    </div>
  )
}
