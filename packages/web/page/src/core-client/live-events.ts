import { type Changed, messagesIn, widened } from '../domain/live-changes'
import { authorized } from './core-client'
import { refreshStale } from './core-api'
import { ticked } from './feed-slice'
import { shareEvents, type Signal } from './shared-events'
import type { AppDispatch } from './store'

const SETTLE_MILLISECONDS = 300
const RETRY_MILLISECONDS = 3_000

const follow = async (tell: (signal: Signal) => void, stop: AbortSignal): Promise<void> => {
  const response = await fetch('/api/events', { headers: authorized(), signal: stop })
  if (!response.ok || !response.body) return

  tell('everything')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let unread = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) return
    const { messages, rest } = messagesIn(unread + value)
    unread = rest
    const heard = messages.filter(message => message.startsWith('data:'))
    if (heard.length > 0) tell(heard)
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
  const hear = (signal: Signal) => {
    changed = signal === 'everything' ? signal : signal.reduce(widened, changed)
    clearTimeout(settling)
    settling = window.setTimeout(refetch, SETTLE_MILLISECONDS)
  }
  const onFocus = () => hear('everything')
  shareEvents({
    follow: tell => follow(tell, stopper.signal),
    heard: hear,
    locks: navigator.locks,
    stop: stopper.signal,
    retry: RETRY_MILLISECONDS,
  })
  hear('everything')
  addEventListener('focus', onFocus)
  return () => {
    stopper.abort()
    removeEventListener('focus', onFocus)
  }
}
