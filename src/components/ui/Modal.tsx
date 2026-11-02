import type { ReactNode } from 'react'
import AntModal from 'antd/es/modal'

export interface ModalProps {
  open: boolean
  title?: ReactNode
  onClose: () => void
  children: ReactNode
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  return (
    <AntModal
      open={open}
      title={title}
      onCancel={onClose}
      footer={null}
      centered
      destroyOnClose
    >
      {children}
    </AntModal>
  )
}

