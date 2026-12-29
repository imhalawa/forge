import { expect, test } from 'bun:test'

import { readPlugin } from '../src/plugins/manifest'
import { DEFINITIONS, type Extra, makeFolder, makePlugin } from './fixtures'

const titled = { type: 'string', title: 'Name' }
const add = {
  name: 'add-note',
  kind: 'command',
  about: 'Adds a note.',
  input: { type: 'object', required: ['name'], properties: { name: titled } },
}
const untitled = { ...add, input: { ...add.input, properties: { name: { type: 'string' } } } }
const list = { name: 'list-notes', kind: 'query', about: 'The notes.' }

const view = { id: 'list', title: 'List', icon: 'story', rows: 'list-notes' }
const section = { ...view, in: 'side' }
const side = { id: 'side', title: 'Side', icon: 'story', where: 'left' }
const item = { id: 'notes', title: 'Notes', icon: 'story' }

const read = (contributes: object, extra: Extra = {}) => () =>
  readPlugin(makePlugin(makeFolder(), 'sample', '', {
    offers: ['read-note', 'write-note', 'list-notes', 'add-note'],
    definitions: [...DEFINITIONS, list, add],
    contributes,
    ...extra,
  }))

test('accepts a long text field in a command input', () => {
  const name = { ...titled, format: 'multiline' }
  const long = { ...add, input: { ...add.input, properties: { name } } }

  expect(read({}, { definitions: [...DEFINITIONS, list, long] })).not.toThrow()
})

test.each([
  ['a view with no place', { views: [view] }, 'view list needs exactly one of "in" or "where"'],
  ['two views with one id', { containers: [side], views: [section, section] }, 'has duplicate ids in views: list'],
  ['a container that is not there', { ribbon: [{ ...item, left: 'side' }] },
    'refers to a container that does not exist: side'],
  ['a page that is not there', { ribbon: [{ ...item, page: 'list' }] }, 'refers to a page that does not exist: list'],
  ['a section that is not there', { empty: [{ view: 'list' }] }, 'refers to a section that does not exist: list'],
  ['a ribbon item that leads nowhere', { ribbon: [item] }, 'ribbon item notes needs "left" or "page"'],
  ['rows nobody answers', { containers: [side], views: [{ ...section, rows: 'write-note' }] },
    'does not offer the query write-note'],
  ['a command nobody answers', { topActions: [{ title: 'Add', icon: 'open', command: 'list-notes' }] },
    'does not offer the command list-notes'],
  ['sessions nobody answers', { sessions: { facts: 'write-note' } }, 'does not offer the query write-note'],
  ['an announcement nobody sends', { announce: ['note-added'] }, 'names the event note-added but does not publish it'],
  ['a refresh on an event nobody sends', { refreshOn: ['note-added'] },
    'names the event note-added but does not publish it'],
  ['a page word forge has not', { containers: [side], views: [{ ...section, pages: ['nowhere'] }] },
    'refers to a page that does not exist: nowhere'],
  ['a theme token forge has not', { themes: [{ id: 't', title: 'T', light: { paper: '#ffffff' } }] },
    'theme t names no token paper'],
  ['two themes with one id', { themes: [{ id: 't', title: 'T' }, { id: 't', title: 'U' }] },
    'has duplicate ids in themes: t'],
  ['shortcuts', { shortcuts: [] }, 'shortcuts: is not a field forge knows'],
  ['a module outside page', { containers: [side], views: [{ ...section, rows: undefined, module: 'a.js' }] },
    'module'],
  ['rows and a module', { containers: [side], views: [{ ...section, module: 'page/a.js' }] },
    'view list needs "rows" or "module", not both'],
  ['neither rows nor a module', { containers: [side], views: [{ ...section, rows: undefined }] },
    'view list needs "rows" or "module", not both'],
  ['an unknown view key', { containers: [side], views: [{ ...section, sizes: [] }] }, 'is not a field forge knows'],
  ['a route on a section', { containers: [side], views: [{ ...section, route: 'notes' }] },
    'view list has "route", which only a page view takes'],
  ['opens on a bottom view', { views: [{ ...view, where: 'bottom', opens: ['acme:'] }] },
    'view list has "opens", which only a page view or a section takes'],
  ['a section accepting what nobody answers', { containers: [side], views: [{ ...section, accepts: 'read-other' }] },
    'does not offer or ask read-other'],
  ['an accepts nobody answers', { views: [{ ...view, where: 'page', accepts: 'read-other' }] },
    'does not offer or ask read-other'],
  ['a style a module would overwrite',
    { views: [{ ...view, rows: undefined, where: 'page', module: 'page/a.js', style: 'page/a.css' }] },
    'would be overwritten'],
])('refuses %s', (_, contributes, reason) => {
  expect(read(contributes)).toThrow(reason)
})

const widget = { id: 'count', title: 'Count', icon: 'story', size: 1, rows: 'list-notes' }

test.each([
  ['a widget with nothing to draw', { widgets: [{ ...widget, rows: undefined }] }, 'needs "rows" or "module"'],
  ['a widget three columns wide', { widgets: [{ ...widget, size: 3 }] }, 'size'],
  ['a widget and a view with one id',
    { widgets: [widget], views: [{ ...view, id: 'count', where: 'page' }] }, 'duplicate ids in views: count'],
  ['widget rows nobody answers', { widgets: [{ ...widget, rows: 'write-note' }] },
    'does not offer the query write-note'],
])('refuses %s', (_, contributes, reason) => {
  expect(read(contributes)).toThrow(reason)
})

test('refuses new work with a required field that has no title', () => {
  const entry = { command: 'add-note', title: 'Add a note', hint: 'A note', yes: 'Add' }
  expect(read({ newWork: [entry] }, { definitions: [...DEFINITIONS, list, untitled] }))
    .toThrow('field name of add-note must be a string with a title')
})

test('reads every key as it was written', () => {
  const run = { title: 'Add', command: 'add-note' }
  const contributes = {
    ribbon: [{ ...item, left: 'side', page: 'all', badge: 'list-notes', order: 1 }],
    containers: [side],
    views: [
      { ...section, pages: ['open', 'list'], actions: [{ ...run, icon: 'open' }], menu: [run] },
      { ...view, id: 'all', where: 'page' },
      { ...view, id: 'joined', in: 'other:main', opens: ['acme:'], accepts: 'read-note' },
    ],
    empty: [{ view: 'list', text: 'None', actions: [{ title: 'Open', address: 'acme:1', as: 'link' }] }],
    quickActions: [{ ...run, icon: 'open', container: 'side' }],
    topActions: [{ ...run, icon: 'open' }],
    widgets: [{ id: 'count', title: 'Count', icon: 'story', size: 2, rows: 'list-notes', order: 0 }],
    status: [{ id: 'waiting', query: 'list-notes', view: 'list', icon: 'story' }],
    newWork: [{ command: 'add-note', title: 'Add a note', hint: 'A note', yes: 'Add' }],
    needsYou: 'list-notes',
    search: { query: 'list-notes', title: 'Notes', icon: 'story' },
    sessions: { facts: 'list-notes', agents: 'list-notes' },
    announce: ['note-updated'],
    refreshOn: ['note-updated'],
  }

  expect(read(contributes)().manifest.contributes).toEqual(contributes as never)
})
