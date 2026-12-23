import type { Settings } from '../../types'

export type Place = 'app' | 'desktop' | 'terminal'

export const NOTIFICATIONS: { topic: string; label: string; places: Place[] }[] = [
  { topic: 'waiting', label: 'Claude waits on you', places: ['app', 'desktop'] },
  { topic: 'done', label: 'Claude is done', places: ['app', 'desktop'] },
  { topic: 'comment', label: 'New review comments', places: ['app', 'desktop', 'terminal'] },
  { topic: 'deploy', label: 'Deployments', places: ['app', 'desktop', 'terminal'] },
  { topic: 'progress', label: 'Change ready, merged or stopped', places: ['terminal'] },
]

export const isMuted = (muted: Settings['muted'], place: Place, topic: string): boolean =>
  muted?.[place]?.includes(topic) ?? false
