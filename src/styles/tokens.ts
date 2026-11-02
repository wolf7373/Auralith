// Font Tokens
export const fontTokens = {
  family: "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  scale: {
    xs: 12,
    sm: 14,
    base: 16,
    md: 20,
    lg: 24,
    xl: 32,
    display: 44,
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
} as const

// Spacing Tokens (exact: 4, 8, 12, 16, 24, 32, 48)
export const spacingTokens = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
  7: 48,
  // Layout Dimensions
  sidebarWidth: 240,
  dockWidth: 320,
  playerBarHeight: 88,
  miniPlayerHeight: 64,
  mobileNavHeight: 64,
  touchTargetMin: 44,
} as const

// Radius Tokens (exact: sm 8, md 16, lg 24, xl 28, full 999)
export const radiusTokens = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 28,
  full: 999,
} as const

// Blur Tokens (glass) (exact: sm 12, md 24, lg 40)
export const blurTokens = {
  sm: 12,
  md: 24,
  lg: 40,
} as const

// Elevation Tokens (4 levels, dynamic shadows with artwork accent)
export const elevationTokens = {
  level1: '0 2px 8px -2px var(--accent-glow-subtle, rgba(124, 92, 255, 0.12)), 0 1px 3px 0 rgba(0, 0, 0, 0.4)',
  level2: '0 4px 16px -4px var(--accent-glow, rgba(124, 92, 255, 0.2)), 0 2px 6px -1px rgba(0, 0, 0, 0.5)',
  level3: '0 8px 24px -6px var(--accent-glow, rgba(124, 92, 255, 0.25)), 0 4px 12px -2px rgba(0, 0, 0, 0.6)',
  level4: '0 16px 40px -8px var(--accent-glow-strong, rgba(124, 92, 255, 0.35)), 0 8px 20px -4px rgba(0, 0, 0, 0.7)',
} as const

// Motion Tokens (fast 200ms, base 300ms, slow 500ms; easing cubic-bezier(0.16, 1, 0.3, 1); spring stiffness 300, damping 24)
export const motionTokens = {
  duration: {
    fast: 0.2,
    base: 0.3,
    slow: 0.5,
  },
  easing: [0.16, 1, 0.3, 1] as const,
  spring: {
    stiffness: 300,
    damping: 24,
  },
  transition: {
    duration: 0.3,
    ease: [0.16, 1, 0.3, 1] as const,
  },
} as const

// Theme Slots (v1 dark active, amoled and light token slots defined for future toggle)
export const themeSlots = {
  dark: '#0B0B10',
  amoled: '#000000',
  light: '#F7F7FA',
} as const

// Color Tokens (Dark glass + Aurora accent)
export const colorTokens = {
  bgBase: '#0B0B10',
  bgSurface: '#12121A',
  bgElevated: '#181824',
  bgGlass: 'rgba(18, 18, 26, 0.75)',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderHover: 'rgba(255, 255, 255, 0.16)',
  textPrimary: '#F7F7FA',
  textSecondary: '#A1A1B2',
  textMuted: '#6B6B7F',
  accentPrimary: '#7C5CFF',
  accentHover: '#6845EF',
  accentGlow: 'rgba(124, 92, 255, 0.25)',
  accentGlowSubtle: 'rgba(124, 92, 255, 0.12)',
  accentGlowStrong: 'rgba(124, 92, 255, 0.35)',
  error: '#ef4444',
  warning: '#f59e0b',
} as const

// Z-Order Tokens (content < MiniPlayer < sheet < modal < toast)
export const zTokens = {
  content: 1,
  miniPlayer: 30,
  sheet: 40,
  modal: 50,
  toast: 60,
} as const
