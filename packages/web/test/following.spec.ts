import { expect, test } from 'bun:test'

import type { CoreEvent } from '@imhalawa/forge-sdk/core-types'
import { following } from '../src/adapters/following'

type Stream = { heard: (event: CoreEvent) => void; opened: () => void; isStopped: boolean }

const event = (id: number) => ({ id, name: 'widget-made', data: {}, by: 'acme', at: 0 }) as CoreEvent

const made = () => {
  const streams: Stream[] = []
  const heard: number[] = []
  const follow = following(
    (_names, listener, opened) => {
      const stream: Stream = { heard: listener, opened, isStopped: false }
      streams.push(stream)
      return () => void (stream.isStopped = true)
    },
    one => heard.push(one.id),
    1,
  )
  return { streams, heard, follow }
}

test('the old stream is told until the new one is open, and no event is told twice', async () => {
  const { streams, heard, follow } = made()
  follow(['widget-made'])
  follow(['widget-made', 'widget-sent'])
  const [old, next] = streams as [Stream, Stream]

  expect(old.isStopped).toBe(false)
  old.heard(event(1))
  next.heard(event(2))
  old.heard(event(2))
  next.opened()
  await Bun.sleep(20)

  expect(heard).toEqual([1, 2])
  expect([old.isStopped, next.isStopped]).toEqual([true, false])
})

test('a stream opened twice over leaves only the newest', async () => {
  const { streams, follow } = made()
  follow(['a'])
  follow(['b'])
  follow(['c'])
  streams[2]!.opened()
  await Bun.sleep(20)

  expect(streams.map(stream => stream.isStopped)).toEqual([true, true, false])
})
