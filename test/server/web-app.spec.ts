import type { Database } from 'bun:sqlite'
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { AppChat, AppConfig, AppOverview, AppRun, AppTable } from '../../types'
import { RUN_CHANGED } from '../../src/server/app-actions'
import { putChat } from '../../src/server/chats'
import { promptsFor, settlePrompt } from '../../src/server/review-drafts'
import { connect, jiraPut, sessionSeen, show } from '../../src/server/store'
import { fillTrackerUrls } from '../../src/server/repairs'
import { startWeb } from '../../src/server/web'

const COMMENT = 'https://github.com/acme/acme-api/pull/7#discussion_r1'
const LANE = { id: 'wt-1', subTask: 'PROJ-2', pr: 'S1·1', branch: 'PROJ-1-cart', base: 'main', state: 'review', worktree: '/tmp/acme-api' }

let folder: string
let config: string
let database: Database
let web: ReturnType<typeof startWeb>

const post = async <Answer>(action: string, body: object = {}) => {
  const address = new URL(web.link({ session: 'chat' }).command.at(-1)!)
  const key = new URLSearchParams(address.hash.slice(1)).get('key')!
  const response = await fetch(new URL(`/api/${action}`, address), { method: 'POST', headers: { 'x-forge-key': key }, body: JSON.stringify({ session: 'chat', ...body }) })
  return { status: response.status, body: await response.json() as Answer & { error?: string } }
}
const readConfig = (name: string) => JSON.parse(readFileSync(join(config, name), 'utf8')) as unknown

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'forge-app-'))
  config = join(folder, 'config')
  mkdirSync(config)
  database = connect(folder)
  database.run('insert into runs values(?,?,?)', ['PROJ-1', JSON.stringify({ parent: 'PROJ-1', maxLanes: 3, lanes: [LANE] }), 1])
  web = startWeb(database, folder, { config, hasToken: async () => true })
})
afterEach(() => { web.stop(); database.close(true); rmSync(folder, { recursive: true, force: true }) })

test('the list of runs shows the progress of the run itself', async () => {
  database.run('insert into runs values(?,?,?)', ['PROJ-5', JSON.stringify({ parent: 'PROJ-5', maxLanes: 3, lanes: [{ ...LANE, subTask: 'PROJ-6' }, { ...LANE, id: 'wt-2', subTask: 'PROJ-7' }] }), 2])
  const { body: overview } = await post<AppOverview>('overview')
  const { body: run } = await post<AppRun>('run', { run: 'PROJ-5' })
  expect(run.tree.count).toBe('0 of 2 done')
  expect(overview.runs.find(({ key }) => key === 'PROJ-5')!.count).toBe(run.tree.count)
  expect(overview.runs.find(({ key }) => key === 'PROJ-5')).toMatchObject({ isDone: false, failed: 0, states: [LANE.state, LANE.state] })
})

test('shows the runs of the store and the tree the pane shows', async () => {
  const { body: overview } = await post<AppOverview>('overview')
  expect(overview.runs.map(run => [run.key, run.needsYou, run.reviews])).toEqual([['PROJ-1', 1, ['/tmp/acme-api']]])
  const { body: run } = await post<AppRun>('run', { run: 'PROJ-1' })
  expect(run.tree.key).toBe('PROJ-1')
  expect(JSON.stringify(run.tree)).toContain('PROJ-2')
  expect((await post('run', { run: 'PROJ-9' })).status).toBe(404)
})

test('saves a run in the store, but never over a change made since it was opened', async () => {
  const { body: opened } = await post<AppRun>('run', { run: 'PROJ-1' })
  const registry = { ...opened.registry, maxLanes: 2 }
  const saved = await post<AppRun>('save-run', { run: 'PROJ-1', stamp: opened.stamp, registry })
  expect(saved.status).toBe(200)
  expect(show(database, 'PROJ-1').maxLanes).toBe(2)
  const stale = await post('save-run', { run: 'PROJ-1', stamp: opened.stamp, registry: { ...registry, maxLanes: 1 } })
  expect([stale.status, stale.body.error]).toEqual([409, RUN_CHANGED])
  expect(show(database, 'PROJ-1').maxLanes).toBe(2)
})

test('refuses a run the registry schema does not allow', async () => {
  const { body: opened } = await post<AppRun>('run', { run: 'PROJ-1' })
  const broken = await post('save-run', { run: 'PROJ-1', stamp: opened.stamp, registry: { ...opened.registry, lanes: [{ ...LANE, state: 'flying' }] } })
  expect(broken.status).toBe(400)
  expect(show(database, 'PROJ-1').lanes[0]!.state).toBe('review')
})

test('hands a prompt to the open chat of the run, and says so when none is open', async () => {
  expect((await post('ask', { run: 'PROJ-1', kind: 'fix', link: COMMENT })).status).toBe(409)
  sessionSeen(database, { id: 'builder', cwd: folder, ticket: 'PROJ-1' })
  expect((await post('ask', { run: 'PROJ-1', kind: 'fix', link: COMMENT })).status).toBe(200)
  const [prompt] = promptsFor(database, 'builder')
  expect(prompt!.text).toContain(COMMENT)
  settlePrompt(database, prompt!.id, true)
  expect(promptsFor(database, 'builder')).toEqual([])
  expect((await post('ask', { run: 'PROJ-1', kind: 'pipeline', link: COMMENT })).status).toBe(200)
  expect(promptsFor(database, 'builder')[0]!.text).toContain('pipelines.json')
  expect((await post('ask', { run: 'PROJ-1', kind: 'constructor', link: COMMENT })).status).toBe(400)
  expect((await post('ask', { run: 'PROJ-1', kind: 'fix', link: 'not a link' })).status).toBe(400)
})

test('shows every table of the store, searches it, and refuses any other name', async () => {
  const { body: table } = await post<AppTable>('table', { table: 'runs', search: 'proj-1' })
  expect(table.rows.map(row => row.key)).toEqual(['PROJ-1'])
  expect(table.tables.map(({ name }) => name)).toContain('jira_items')
  expect((await post<AppTable>('table', { table: 'runs', search: '%' })).body.count).toBe(0)
  expect((await post('table', { table: 'runs"; drop table runs; --' })).status).toBe(404)
})

test('keeps the pipelines it was not asked to change, and refuses a broken one', async () => {
  const kept = { server: 'ci.example.com', project: 'Acme_Web', note: 'kept' }
  writeFileSync(join(config, 'pipelines.json'), JSON.stringify({ 'acme-web': kept }))
  const added = [{ server: 'ci.example.com', project: 'Acme_Api', environments: { testing: 'Acme_Api_Test' } }]
  expect((await post('save-pipeline', { repository: 'acme-api', pipeline: added })).status).toBe(200)
  expect((await post('save-pipeline', { repository: 'acme-api', pipeline: [{ server: '', project: '' }] })).status).toBe(400)
  expect(readConfig('pipelines.json')).toEqual({ 'acme-web': kept, 'acme-api': added })
  await post('save-pipeline', { repository: 'acme-api', pipeline: null })
  expect(readConfig('pipelines.json')).toEqual({ 'acme-web': kept })
})

test('changes no settings file it cannot read', async () => {
  writeFileSync(join(config, 'pipelines.json'), '{ broken')
  expect((await post('save-pipeline', { repository: 'acme-api', pipeline: { none: true } })).status).toBe(500)
  expect(readFileSync(join(config, 'pipelines.json'), 'utf8')).toBe('{ broken')
})

test('gives a word a meaning, stores the editor, and never answers with a token', async () => {
  writeFileSync(join(config, 'settings.json'), JSON.stringify({ teamcityTokens: { 'teamcity.example.com': 'TEAMCITY_TOKEN' } }))
  writeFileSync(join(config, 'states.json'), JSON.stringify({ jira: { status: { Doing: 'unmapped' } } }))
  expect((await post('save-state', { vendor: 'jira', field: 'status', raw: 'Doing', meaning: 'progress' })).status).toBe(200)
  expect((await post('save-state', { vendor: 'jira', field: 'status', raw: 'Never', meaning: 'done' })).status).toBe(404)
  expect(readConfig('states.json')).toEqual({ jira: { status: { Doing: 'progress' } } })
  const { body } = await post<AppConfig>('save-settings', { editor: 'zed' })
  expect(body.settings.editor).toBe('zed')
  expect(body.servers).toEqual([{ server: 'teamcity.example.com', token: 'TEAMCITY_TOKEN', isSet: true }])
})

test('keeps which notifications are off, and nothing forge does not send', async () => {
  const save = (place: string, topic: string, isOn: unknown) => post<AppConfig>('save-notification', { place, topic, isOn })
  await post('save-settings', { editor: 'zed' })
  await save('app', 'done', false)
  await save('app', 'done', false)
  await save('terminal', 'deploy', false)
  expect(readConfig('settings.json')).toEqual({ editor: 'zed', muted: { app: ['done'], terminal: ['deploy'] } })
  expect((await post<AppOverview>('overview')).body.muted).toEqual({ app: ['done'], terminal: ['deploy'] })
  expect((await save('app', 'done', true)).body.settings.muted).toEqual({ app: [], terminal: ['deploy'] })
  for (const [place, topic, isOn] of [['terminal', 'done', false], ['app', 'nothing', false], ['app', 'done', 'no']] as const) {
    expect((await save(place, topic, isOn)).status).toBe(400)
  }
})

test('sends a message to a chat, shows its answer, and keeps a message the chat did not take', async () => {
  expect((await post('chat-send', { chat: 'builder', text: 'Go on' })).status).toBe(404)
  sessionSeen(database, { id: 'builder', cwd: folder })
  expect((await post('chat-send', { chat: 'builder', text: 'Go on' })).status).toBe(409)
  putChat(database, { session: 'builder', state: 'idle' })
  expect((await post('chat-send', { chat: 'builder', text: '  ' })).status).toBe(400)
  const { body: sent } = await post<AppChat>('chat-send', { chat: 'builder', text: 'Go on' })
  expect(sent.sending.map(({ text }) => text)).toEqual(['Go on'])
  settlePrompt(database, sent.sending[0]!.id, true)
  putChat(database, { session: 'builder', state: 'working' })
  putChat(database, { session: 'builder', state: 'idle', isDone: true, message: { role: 'claude', text: 'Done.' } })
  const refused = await post<AppChat>('chat-send', { chat: 'builder', text: 'And this' })
  settlePrompt(database, refused.body.sending[0]!.id, false)
  const { body: chat } = await post<AppChat>('chat', { chat: 'builder' })
  expect(chat.sending).toEqual([])
  expect(chat.messages.map(({ role, text, isRefused }) => [role, text, isRefused ?? false])).toEqual([['you', 'Go on', false], ['claude', 'Done.', false], ['you', 'And this', true]])
  const { body: overview } = await post<AppOverview>('overview')
  expect(overview.sessions[0]!.chat).toMatchObject({ state: 'idle', last: 'And this' })
  expect(overview.sessions[0]!.chat!.done).toBeGreaterThan(0)
})

test('a chat keeps the time it changed state while it only says it is alive', async () => {
  sessionSeen(database, { id: 'builder', cwd: folder })
  putChat(database, { session: 'builder', state: 'waiting', note: 'Claude asks you a question.' })
  const read = async () => (await post<AppOverview>('overview')).body.sessions[0]!.chat
  const before = await read()
  await Bun.sleep(5)
  putChat(database, { session: 'builder', state: 'waiting' })
  expect(await read()).toEqual(before)
})

test('a run whose pull requests are all merged is finished only when its work is done', async () => {
  const merged = JSON.stringify({ parent: 'PROJ-1', maxLanes: 3, lanes: [{ ...LANE, state: 'merged' }] })
  database.run('update runs set registry=? where key=?', [merged, 'PROJ-1'])
  const { body: overview } = await post<AppOverview>('overview')
  const { body: run } = await post<AppRun>('run', { run: 'PROJ-1' })
  expect(run.tree.icon).not.toBe('done')
  expect(overview.runs[0]!.isDone).toBe(false)
})

test('a replaced attempt at a change does not wait on the user', async () => {
  const plan = { parent: { title: 'Widget limit' }, subTasks: [], prs: [{ pr: LANE.pr, subTask: LANE.subTask, name: 'Read the limit' }] }
  const lanes = [{ ...LANE, state: 'merged' }, { ...LANE, id: 'wt-9', state: 'stopped' }]
  database.run('update runs set registry=? where key=?', [JSON.stringify({ parent: 'PROJ-1', maxLanes: 3, plan, lanes }), 'PROJ-1'])
  const { body: overview } = await post<AppOverview>('overview')
  expect(overview.runs[0]).toMatchObject({ needsYou: 0, states: ['merged'] })
})

const TOO_LONG = expect.stringContaining('has a name longer than 5 words: Read the limit of every single widget')

test('names what a run does not show right, asks the chat to fix it, and fills the Jira address itself', async () => {
  const plan = { parent: { key: 'PROJ-1', title: 'Widget limit' }, prs: [{ pr: LANE.pr, subTask: LANE.subTask, base: 'main', dependsOn: [], name: 'Read the limit of every single widget' }] }
  database.run('update runs set registry=? where key=?', [JSON.stringify({ parent: 'PROJ-1', maxLanes: 3, plan, lanes: [LANE] }), 'PROJ-1'])
  const breaks = async () => (await post<AppRun>('run', { run: 'PROJ-1' })).body.breaks
  expect(await breaks()).toEqual(expect.arrayContaining(['The tickets have no link: the plan has no trackerUrl', TOO_LONG]))
  jiraPut(database, { source: { server: 'jira', cloudId: 'acme.atlassian.net' }, items: ['PROJ-1', LANE.subTask].map(key => ({ key, summary: 'Widget limit' })) })
  fillTrackerUrls(database)
  expect(await breaks()).toEqual([TOO_LONG])
  sessionSeen(database, { id: 'builder', cwd: folder, ticket: 'PROJ-1' })
  expect((await post('ask', { run: 'PROJ-1', kind: 'tidy' })).status).toBe(200)
  expect(promptsFor(database, 'builder').at(-1)!.text).toContain('longer than 5 words')
})
