import type { ReactNode } from 'react'
import { Drawer as VaulDrawer } from 'vaul'

export interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  trigger?: ReactNode
}

export function Drawer({ open, onOpenChange, children, trigger }: DrawerProps) {
  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <VaulDrawer.Trigger asChild>{trigger}</VaulDrawer.Trigger>}
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50" />
        <VaulDrawer.Content className="bg-neutral-900 border-t border-neutral-800 flex flex-col rounded-t-[16px] fixed bottom-0 left-0 right-0 max-h-[92vh] z-50 p-4 outline-none">
          <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-neutral-700 mb-4" />
          <div className="flex-1 overflow-y-auto">{children}</div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  )
}

