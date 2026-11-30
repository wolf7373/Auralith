// Font Tokens
export const fontTokens = {
  family: "'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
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
    extrabold: 800,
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

// Radius Tokens (Stitch: sm 4, md 12, lg 16, xl 24, full 999)
export const radiusTokens = {
  sm: 4,
  md: 12,
  lg: 16,
  xl: 24,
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
  level1: '0 2px 8px -2px var(--accent-glow-subtle, rgba(245, 158, 11, 0.1)), 0 1px 3px 0 rgba(0, 0, 0, 0.4)',
  level2: '0 4px 16px -4px var(--accent-glow, rgba(245, 158, 11, 0.22)), 0 2px 6px -1px rgba(0, 0, 0, 0.5)',
  level3: '0 8px 24px -6px var(--accent-glow, rgba(245, 158, 11, 0.22)), 0 4px 12px -2px rgba(0, 0, 0, 0.6)',
  level4: '0 16px 40px -8px var(--accent-glow-strong, rgba(245, 158, 11, 0.32)), 0 8px 20px -4px rgba(0, 0, 0, 0.7)',
} as const

// Motion Tokens (instant 100ms, fast 200ms, base 300ms, slow 500ms, cinematic 800ms)
export const motionTokens = {
  duration: {
    instant: 0.1,
    fast: 0.2,
    base: 0.3,
    slow: 0.5,
    cinematic: 0.8,
  },
  easing: [0.16, 1, 0.3, 1] as const,
  overshootEasing: [0.34, 1.56, 0.64, 1] as const,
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
  dark: '#10131A',
  amoled: '#000000',
  light: '#F4F1FA',
} as const

// Color Tokens: mirror of the :root vars in src/index.css (Stitch "Auralith" palette, 2026-11-30)
export const colorTokens = {
  bgBase: '#10131A',
  bgSurface: '#1D2026',
  bgElevated: '#272A31',
  bgGlass: 'rgba(29, 32, 38, 0.72)',
  borderSubtle: '#32353C',
  borderHover: 'rgba(225, 226, 235, 0.2)',
  textPrimary: '#E1E2EB',
  textSecondary: '#D8C3AD',
  textMuted: '#A08E7A',
  onAccent: '#2A1700',
  primary: '#F59E0B',
  primarySoft: '#FFC174',
  accentPrimary: '#8B5CF6',
  accentSecondary: '#D0BCFF',
  accentHover: '#7C4DEA',
  accentGlow: 'rgba(245, 158, 11, 0.22)',
  accentGlowSubtle: 'rgba(245, 158, 11, 0.1)',
  accentGlowStrong: 'rgba(245, 158, 11, 0.32)',
  like: '#FFBBBE',
  success: '#3DD6C6',
  error: '#FFB4AB',
  warning: '#FFB95F',
} as const

// Z-Order Tokens (content < drawerOverlay < drawer/sheet < video/miniPlayer < modal/popover < toast)
export const zTokens = {
  content: 1,
  drawerOverlay: 20,
  drawer: 25,
  sheet: 25,
  video: 30,
  miniPlayer: 30,
  popover: 50,
  modal: 50,
  toast: 60,
} as const
