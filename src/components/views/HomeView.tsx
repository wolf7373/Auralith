import { usePlayerStore } from '../../stores/playerStore'
import { HomeGreeting } from './HomeGreeting'
import { HomeResumeCard } from './HomeResumeCard'
import { HomeQuickImports } from './HomeQuickImports'
import { PlayAgainRow } from './PlayAgainRow'
import { HomeLikedSongs } from './HomeLikedSongs'
import { HomeForYou } from './HomeForYou'
import { HomeMoods } from './HomeMoods'
import { HomeYourFiles } from './HomeYourFiles'

/**
 * Home (UI v2), over the aura stage: the big greeting, the "Continue listening" monolith, then shelves of covers.
 * With nothing played yet, search and "open a file" come first instead; otherwise they sit at the end.
 */
export function HomeView() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack))

  return (
    <div className="@container pt-6 md:pt-10 pb-12 px-6 max-w-5xl mx-auto space-y-8 select-none">
      <HomeGreeting />
      <HomeQuickImports />
      {hasTrack && <HomeResumeCard />}
      <PlayAgainRow />
      <HomeForYou />
      <HomeMoods />
      <HomeLikedSongs />
      <HomeYourFiles />
    </div>
  )
}
