import { useEffect, type ReactNode } from 'react'
import { MotionConfigProvider } from './Motion'
import { useUIStore } from '../../stores/uiStore'

interface AppConfigProviderProps {
  children: ReactNode
}

/** App-wide setup: performance tier on <html data-tier> (CSS reads it) and the motion config. Colours come from CSS variables. */
export function AppConfigProvider({ children }: AppConfigProviderProps) {
  const tier = useUIStore((s) => s.performanceTier)

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.tier = tier
    }
  }, [tier])

  return <MotionConfigProvider>{children}</MotionConfigProvider>
}
