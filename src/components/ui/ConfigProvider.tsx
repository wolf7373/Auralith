import type { ReactNode } from 'react'
import ConfigProvider from 'antd/es/config-provider'
import theme from 'antd/es/theme'
import { colorTokens, radiusTokens } from '../../styles/tokens'

interface AppConfigProviderProps {
  children: ReactNode
}

export function AppConfigProvider({ children }: AppConfigProviderProps) {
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
        },
      }}
    >
      {children}
    </ConfigProvider>
  )
}

