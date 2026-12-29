import { type Changed, messagesIn, widened } from '../domain/live-changes'
import { authorized } from './core-client'
import { refreshStale } from './core-api'
import { ticked } from './feed-slice'
import type { AppDispatch } from './store'

const SETTLE_MILLISECONDS = 300
const RETRY_MILLISECONDS = 3_000

type Hear = (update: (changed: Changed) => Changed) => void

const all = (): Changed => 'everything'

const follow = async (hear: Hear, signal: AbortSignal): Promise<void> => {
  const response = await fetch('/api/events', { headers: authorized(), signal })
  if (!response.ok || !response.body) return

  hear(all)
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let unread = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) return
    const { messages, rest } = messagesIn(unread + value)
    unread = rest
    const heard = messages.filter(message => message.startsWith('data:'))
    if (heard.length > 0) hear(changed => heard.reduce(widened, changed))
  }
}

export const followCore = (dispatch: AppDispatch): (() => void) => {
  const stopper = new AbortController()
  let settling = 0
  let changed: Changed = []
  const refetch = () => {
    const settled = changed
    changed = []
    dispatch(ticked())
    void dispatch(refreshStale(settled))
  }
  const hear: Hear = update => {
    changed = update(changed)
    clearTimeout(settling)
    settling = window.setTimeout(refetch, SETTLE_MILLISECONDS)
  }
  const onFocus = () => hear(all)
  const keepFollowing = async () => {
    while (!stopper.signal.aborted) {
      await follow(hear, stopper.signal).catch(() => undefined)
      await new Promise(resolve => setTimeout(resolve, RETRY_MILLISECONDS))
    }
  }
  void keepFollowing()
  addEventListener('focus', onFocus)
  return () => {
    stopper.abort()
    removeEventListener('focus', onFocus)
  }
}
