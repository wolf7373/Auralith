import type { ReactNode } from 'react'
import { motion, AnimatePresence, MotionConfig, Reorder, useDragControls } from 'framer-motion'
import { motionTokens } from '../../styles/tokens'
import { useUIStore } from '../../stores/uiStore'

// eslint-disable-next-line react-refresh/only-export-components
export { motion, AnimatePresence, Reorder, useDragControls }

export interface MotionWrapperProps {
  children: ReactNode
  className?: string
  layoutId?: string
  onClick?: () => void
}

export function MotionConfigProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={motionTokens.transition}>
      {children}
    </MotionConfig>
  )
}

export function FadeSlide({ children, className }: MotionWrapperProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={motionTokens.transition}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function PressScale({ children, className, onClick }: MotionWrapperProps) {
  return (
    <motion.div
      whileTap={{ scale: 0.95 }}
      transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function HoverLift({ children, className, onClick }: MotionWrapperProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerContainer({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const isLowTier = useUIStore((s) => s.performanceTier === 'low')

  return (
    <motion.div
      initial={isLowTier ? false : 'hidden'}
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: {
          opacity: 1,
          transition: {
            staggerChildren: isLowTier ? 0 : 0.04,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className,
  index = 0,
}: {
  children: ReactNode
  className?: string
  index?: number
}) {
  const isLowTier = useUIStore((s) => s.performanceTier === 'low')

  // In low tier or past first 12 items, avoid stagger animation overhead
  if (index >= 12 || isLowTier) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: {
          opacity: 1,
          y: 0,
          transition: motionTokens.transition,
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
