import { usePlayerStore } from '../../stores/playerStore'
import { HomeGreeting } from './HomeGreeting'
import { HomeResumeCard } from './HomeResumeCard'
import { HomeQuickImports } from './HomeQuickImports'
import { PlayAgainRow } from './PlayAgainRow'
import { HomeForYou } from './HomeForYou'
import { HomeMoods } from './HomeMoods'
import { HomeLikedSongs } from './HomeLikedSongs'

export function HomeView() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack))

  return (
    <div className="@container pt-6 md:pt-10 pb-12 px-6 max-w-5xl mx-auto space-y-8 select-none">
      <HomeGreeting />
      <div className={`grid gap-5 @4xl:items-start ${hasTrack ? '@4xl:grid-cols-[3fr_2fr]' : ''}`}>
        <HomeResumeCard />
        <HomeQuickImports />
      </div>
      <HomeForYou />
      <HomeMoods />
      <PlayAgainRow />
      <HomeLikedSongs />
    </div>
  )
}
