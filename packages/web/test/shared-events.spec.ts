import { afterEach, expect, test } from 'bun:test'

import { type Signal, shareEvents } from '../page/src/core-client/shared-events'

const tabs: AbortController[] = []

afterEach(() => tabs.splice(0).forEach(tab => tab.abort()))

const fakeLocks = () => {
  let tail: Promise<unknown> = Promise.resolve()
  const request = (_name: string, { signal }: LockOptions, run: () => Promise<void>) => {
    const held = tail.then(() => (signal?.aborted ? undefined : run()))
    tail = held.catch(() => undefined)
    return held
  }
  return { request } as unknown as LockManager
}

const openTab = (locks: LockManager, isRefused = false) => {
  const tab = new AbortController()
  tabs.push(tab)
  const heard: Signal[] = []
  const streams: ((signal: Signal) => void)[] = []
  const follow = async (tell: (signal: Signal) => void) => {
    streams.push(tell)
    if (isRefused) return
    await new Promise(resolve => tab.signal.addEventListener('abort', resolve))
  }
  shareEvents({ follow, heard: signal => heard.push(signal), locks, stop: tab.signal, retry: 5 })
  return { heard, streams, close: () => tab.abort() }
}

test('opens one stream for two tabs, and both hear it', async () => {
  const locks = fakeLocks()
  const first = openTab(locks)
  const second = openTab(locks)
  await Bun.sleep(20)

  first.streams[0]?.(['data: one'])
  await Bun.sleep(20)

  expect([first.streams.length, second.streams.length]).toEqual([1, 0])
  expect(first.heard).toEqual([['data: one']])
  expect(second.heard).toEqual([['data: one']])
})

test('hands the stream to the next tab when the leader closes', async () => {
  const locks = fakeLocks()
  const first = openTab(locks)
  const second = openTab(locks)
  const third = openTab(locks)
  await Bun.sleep(20)

  first.close()
  await Bun.sleep(30)
  second.streams[0]?.('everything')
  await Bun.sleep(20)

  expect(second.streams).toHaveLength(1)
  expect(third.heard).toEqual(['everything'])
})

test('lets another tab try when the stream is refused', async () => {
  const locks = fakeLocks()
  openTab(locks, true)
  const second = openTab(locks)
  await Bun.sleep(30)

  expect(second.streams.length).toBeGreaterThan(0)
})
