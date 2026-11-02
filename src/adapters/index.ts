import { adapterRegistry } from './types'
import { LocalAudioAdapter } from './LocalAudioAdapter'
import { YouTubeAdapter } from './YouTubeAdapter'

// Register core adapters with registry
adapterRegistry.register('local', () => new LocalAudioAdapter())
adapterRegistry.register('youtube', () => new YouTubeAdapter())

export * from './types'
export * from './PlaybackAdapterManager'
export * from './LocalAudioAdapter'
export * from './YouTubeAdapter'

