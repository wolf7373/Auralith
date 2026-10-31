export function App() {
  return (
    <div className="flex h-screen w-screen flex-col bg-neutral-950 text-neutral-100">
      {/* Desktop 3-column layout / Mobile main area */}
      <div className="flex flex-1 min-h-0">
        {/* Column 1: Navigation Sidebar (Hidden on mobile) */}
        <aside
          aria-label="Sidebar Navigation"
          className="hidden md:flex w-64 flex-col border-r border-neutral-800 p-4"
        >
          <div className="font-bold text-lg mb-4">Again-gain</div>
          <nav className="flex flex-col gap-2 text-sm text-neutral-400">
            <span>Home</span>
            <span>Search</span>
            <span>Library</span>
          </nav>
        </aside>

        {/* Column 2: Main Content Area */}
        <main
          aria-label="Main Content"
          className="flex-1 overflow-y-auto p-4"
        >
          <h1 className="text-xl font-semibold mb-2">Main Content</h1>
          <p className="text-neutral-400 text-sm">
            Phase 1 Foundation Shell
          </p>
        </main>

        {/* Column 3: Video / Lyrics Dock (Hidden on mobile) */}
        <aside
          aria-label="Video and Lyrics Dock"
          className="hidden lg:flex w-80 flex-col border-l border-neutral-800 p-4"
        >
          <h2 className="font-semibold text-md mb-2">Dock Area</h2>
          <div className="text-sm text-neutral-400">
            Video Player &amp; Lyrics Dock Placeholder
          </div>
        </aside>
      </div>

      {/* Persistent Bottom Bar: Player Bar on Desktop / Mobile Bottom Nav + Player */}
      <footer
        aria-label="Player and Navigation Bar"
        className="h-20 border-t border-neutral-800 bg-neutral-900 px-4 py-2 flex items-center justify-between"
      >
        <div className="text-sm">Player Controls Placeholder</div>
        <div className="md:hidden flex gap-4 text-xs text-neutral-400">
          <span>Home</span>
          <span>Search</span>
          <span>Library</span>
        </div>
      </footer>
    </div>
  )
}

export default App
