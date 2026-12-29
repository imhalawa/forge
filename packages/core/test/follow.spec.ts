import { afterAll, expect, test } from 'bun:test'
import { join } from 'node:path'

import { followEvents } from '@imhalawa/forge-sdk/client'
import type { CoreEvent } from '@imhalawa/forge-sdk/core-types'
import { Core } from '../src/core'
import { serve } from '../src/server'
import { makeFolder, waitUntil } from './fixtures'

const QUIET_MILLISECONDS = 12_000

const folder = makeFolder()
const socket = join(folder, 'core.sock')
const core = new Core(folder, socket)
const server = serve(core, socket)

const WIDGET_EVENTS = ['widget-made', 'gadget-made', 'widget-broke', 'widget-sent']
core.catalog.add(
  'acme',
  WIDGET_EVENTS.map(name => ({ name, kind: 'event' as const, about: name, output: { type: 'object' as const } })),
)

const publish = (name: string) => core.commit('client-test', { events: [{ name }] })
const namesOf = (events: CoreEvent[]) => events.map(event => event.name)

afterAll(async () => {
  await server.stop(true)
  await core.stop()
})

test('tells a follower the events it asked for, from now on', () => {
  const heard: CoreEvent[] = []
  publish('widget-made')
  const stop = core.follow(['widget-made'], event => heard.push(event))
  publish('widget-made')
  publish('gadget-made')
  stop()
  publish('widget-made')

  expect(namesOf(heard)).toEqual(['widget-made'])
})

test('leaves the mark of a plugin alone', () => {
  core.store.events.setMark('acme', 1)
  core.follow(['widget-made'], () => undefined)
  publish('widget-made')

  expect(core.store.events.mark('acme')).toBe(1)
  expect(core.store.events.mark('client-test')).toBeUndefined()
})

test('a follower that fails does not stop a commit', () => {
  core.follow(['widget-broke'], () => {
    throw new Error('closed')
  })

  expect(() => publish('widget-broke')).not.toThrow()
})

test('any client follows over the socket, also after a quiet time, and learns when the core goes', async () => {
  const heard: CoreEvent[] = []
  const ended: string[] = []
  const stopped: string[] = []
  followEvents('test', ['widget-sent'], event => heard.push(event), socket, problem => ended.push(problem.code))
  const stop = followEvents('other', ['widget-sent'], () => undefined, socket, problem => stopped.push(problem.code))
  await Bun.sleep(QUIET_MILLISECONDS)
  stop()
  publish('widget-sent')
  await waitUntil(() => heard.length > 0)
  await server.stop(true)
  await waitUntil(() => ended.length > 0)

  expect(namesOf(heard)).toEqual(['widget-sent'])
  expect(ended).toEqual(['unavailable'])
  expect(stopped).toEqual([])
}, QUIET_MILLISECONDS * 2)

test('a follower learns when it is followed, and misses nothing from then on', async () => {
  const path = join(folder, 'opened.sock')
  const other = serve(core, path)
  const heard: CoreEvent[] = []
  let isOpen = false
  const opened = () => void (isOpen = true)
  const stop = followEvents('test', ['widget-made'], event => heard.push(event), path, undefined, opened)
  await waitUntil(() => isOpen)
  publish('widget-made')
  await waitUntil(() => heard.length > 0)
  stop()
  await other.stop(true)
})

test('a follower says who it is and what it wants', async () => {
  const other = serve(core, join(folder, 'other.sock'))
  const statusOf = async (query: string) =>
    (await fetch(`http://forge/events?${query}`, { unix: join(folder, 'other.sock') })).status

  expect([await statusOf('names=widget-made'), await statusOf('client=test')]).toEqual([400, 400])
  await other.stop(true)
})
