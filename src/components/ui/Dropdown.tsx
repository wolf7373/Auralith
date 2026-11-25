import type { ReactNode } from 'react'
import AntDropdown from 'antd/es/dropdown'
import type { MenuProps } from 'antd/es/menu'
import { zTokens } from '../../styles/tokens'

export interface DropdownProps {
  items: MenuProps['items']
  children: ReactNode
  trigger?: ('click' | 'hover')[]
}

export function Dropdown({ items, children, trigger = ['click'] }: DropdownProps) {
  return (
    <AntDropdown menu={{ items }} trigger={trigger} styles={{ root: { zIndex: zTokens.popover } }}>
      {children}
    </AntDropdown>
  )
}

