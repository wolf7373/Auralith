import type { ReactNode } from 'react'
import { Drawer as VaulDrawer } from 'vaul'

export interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  trigger?: ReactNode
}

const NESTED_DIALOG = '[role="dialog"] [role="dialog"]'

export function Drawer({ open, onOpenChange, children, trigger }: DrawerProps) {
  // If drawer is closed, do not render any DOM elements to prevent desktop ghost outlines or handles
  if (!open && !trigger) {
    return null
  }

  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <VaulDrawer.Trigger asChild>{trigger}</VaulDrawer.Trigger>}
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 bg-black/75 backdrop-blur-md z-[var(--z-drawer-overlay,20)]" />
        <VaulDrawer.Content
          // The video (and its chip buttons, e.g. "Video dekho") is drawn over the drawer from #yt-player-container,
          // outside the drawer's DOM: a tap there is not an "outside" tap and must not close the drawer.
          // A modal open inside the drawer (e.g. Add to playlist) is the top layer: a tap outside must not close the drawer under it.
          onPointerDownOutside={(e) => {
            if (e.target instanceof Element && e.target.closest('#yt-player-container')) e.preventDefault()
            else if (document.querySelector(NESTED_DIALOG)) e.preventDefault()
          }}
          // Escape with a menu or modal open inside the drawer closes only that (it handles the key), not the drawer.
          onEscapeKeyDown={(e) => {
            if (document.querySelector(`[role="dialog"] [role="menu"], ${NESTED_DIALOG}`)) e.preventDefault()
          }}
          className="bg-[var(--bg-base)] border-t md:border border-[var(--border-subtle)] flex flex-col rounded-t-[28px] md:rounded-[28px] fixed bottom-0 left-0 right-0 md:left-1/2 md:-translate-x-1/2 max-h-[92dvh] md:max-h-[85dvh] max-w-[560px] w-full mx-auto z-[var(--z-drawer,25)] p-5 outline-none shadow-2xl overflow-hidden">
          <div className="mx-auto w-10 h-1 flex-shrink-0 rounded-full bg-[var(--border-subtle)] mb-3 md:hidden" />
          <div className="flex-1 overflow-y-auto">{children}</div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  )
}
