export type Signal = string[] | 'everything'

type Sharing = {
  follow: (tell: (signal: Signal) => void) => Promise<void>
  heard: (signal: Signal) => void
  locks: LockManager
  stop: AbortSignal
  retry: number
}

const NAME = 'forge-events'

export const shareEvents = ({ follow, heard, locks, stop, retry }: Sharing): void => {
  const channel = new BroadcastChannel(NAME)
  channel.onmessage = ({ data }: MessageEvent<Signal>) => heard(data)
  const tell = (signal: Signal) => {
    if (stop.aborted) return
    heard(signal)
    channel.postMessage(signal)
  }
  const keepFollowing = async () => {
    while (!stop.aborted) {
      await locks.request(NAME, { signal: stop }, () => follow(tell)).catch(() => undefined)
      await new Promise(resolve => setTimeout(resolve, retry))
    }
  }
  stop.addEventListener('abort', () => channel.close())
  void keepFollowing()
}
