import { authorized } from './core-client'
import { refreshAll } from './core-api'
import { ticked } from './feed-slice'
import type { AppDispatch } from './store'

const SETTLE_MILLISECONDS = 300
const RETRY_MILLISECONDS = 3_000

const follow = async (changed: () => void, signal: AbortSignal): Promise<void> => {
  const response = await fetch('/api/events', { headers: authorized(), signal })
  if (!response.ok || !response.body) return

  changed()
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  while (true) {
    const { value, done } = await reader.read()
    if (done) return
    if (value.includes('data:')) changed()
  }
}

export const followCore = (dispatch: AppDispatch): (() => void) => {
  const stopper = new AbortController()
  let settling = 0
  const refetch = () => {
    dispatch(ticked())
    void dispatch(refreshAll())
  }
  const changed = () => {
    clearTimeout(settling)
    settling = window.setTimeout(refetch, SETTLE_MILLISECONDS)
  }
  const keepFollowing = async () => {
    while (!stopper.signal.aborted) {
      await follow(changed, stopper.signal).catch(() => undefined)
      await new Promise(resolve => setTimeout(resolve, RETRY_MILLISECONDS))
    }
  }
  void keepFollowing()
  addEventListener('focus', changed)
  return () => {
    stopper.abort()
    removeEventListener('focus', changed)
  }
}
