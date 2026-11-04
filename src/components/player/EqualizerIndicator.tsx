import { usePlayerStore } from '../../stores/playerStore'
import { motion } from '../ui'

export function EqualizerIndicator() {
  const isPlaying = usePlayerStore((s) => s.isPlaying)

  return (
    <div
      className="flex items-end gap-0.5 h-4 w-4"
      aria-label={isPlaying ? 'Audio playing' : 'Audio paused'}
    >
      {[0.4, 0.8, 0.5, 0.9].map((height, i) => (
        <motion.span
          key={i}
          className="w-0.5 bg-[var(--accent-primary)] rounded-full"
          animate={
            isPlaying
              ? {
                  height: ['20%', `${height * 100}%`, '20%'],
                }
              : { height: '20%' }
          }
          transition={
            isPlaying
              ? {
                  duration: 0.6 + i * 0.15,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  ease: 'easeInOut',
                }
              : { duration: 0.2 }
          }
          style={{ minHeight: 3 }}
        />
      ))}
    </div>
  )
}

