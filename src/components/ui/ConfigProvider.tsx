import { useEffect, type ReactNode } from 'react'
import ConfigProvider from 'antd/es/config-provider'
import theme from 'antd/es/theme'
import { colorTokens, radiusTokens, fontTokens } from '../../styles/tokens'
import { MotionConfigProvider } from './Motion'
import { useUIStore } from '../../stores/uiStore'

interface AppConfigProviderProps {
  children: ReactNode
}

export function AppConfigProvider({ children }: AppConfigProviderProps) {
  const tier = useUIStore((s) => s.performanceTier)

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.tier = tier
    }
  }, [tier])

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: colorTokens.accentPrimary,
          colorBgBase: colorTokens.bgBase,
          colorBgContainer: colorTokens.bgSurface,
          colorBgElevated: colorTokens.bgElevated,
          colorBorder: colorTokens.borderSubtle,
          colorText: colorTokens.textPrimary,
          colorTextSecondary: colorTokens.textSecondary,
          colorError: colorTokens.error,
          colorWarning: colorTokens.warning,
          borderRadius: radiusTokens.md,
          fontFamily: fontTokens.family,
        },
      }}
    >
      <MotionConfigProvider>{children}</MotionConfigProvider>
    </ConfigProvider>
  )
}
