import { MERGE } from './question'
import type { Lane } from './run'

const NO_FINDING = { finding: null, stoppedFrom: null }

export const settledLane = (lane: Lane, answer: string): Partial<Lane> | undefined => {
  if (lane.state === 'call' && answer === MERGE) return { state: 'merged' }
  if (lane.stoppedFrom === 'queue' && answer === 'Try again') return { state: 'pending', ...NO_FINDING }
  if (lane.prClosed && (answer === 'Drop this part' || answer === 'Drop it')) return { state: 'dropped' }
  return undefined
}
