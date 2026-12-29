import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { listOf, NAME, onlyFields, TEXT, TEXTS } from './schema-parts'

const REFERENCE: Schema = { type: 'string', pattern: '^([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*$' }
const ORDER: Schema = { type: 'number' }

const running = (required: Record<string, Schema>, optional: Record<string, Schema> = {}): Schema => ({
  anyOf: [
    onlyFields({ ...required, command: NAME }, optional),
    onlyFields({ ...required, address: TEXT }, optional),
  ],
})

const TITLED = running({ title: TEXT })
const ICONED = running({ title: TEXT, icon: TEXT })
const NAMED = { id: NAME, title: TEXT, icon: TEXT }

const RIBBON_ITEM = onlyFields(NAMED, { left: REFERENCE, page: REFERENCE, badge: NAME, order: ORDER })
const CONTAINER = onlyFields({ ...NAMED, where: { enum: ['left', 'right'] } }, { order: ORDER })
const builtFile = (ending: string): Schema =>
  ({ type: 'string', pattern: `^page/[a-z0-9-]+(\\.[a-z0-9-]+)*\\.${ending}$` })

const VIEW = onlyFields(
  NAMED,
  {
    rows: NAME,
    module: builtFile('js'),
    style: builtFile('css'),
    route: NAME,
    opens: TEXTS,
    accepts: NAME,
    hides: listOf({ enum: ['bottom'] }),
    tabbed: { type: 'boolean' },
    in: REFERENCE,
    where: { enum: ['bottom', 'page'] },
    pages: TEXTS,
    actions: listOf(ICONED),
    menu: listOf(TITLED),
    order: ORDER,
  },
)
const WIDGET = onlyFields(
  { ...NAMED, size: { enum: [1, 2] } },
  { rows: NAME, module: builtFile('js'), style: builtFile('css'), order: ORDER },
)
const EMPTY_ACTION = running({ title: TEXT, as: { enum: ['link', 'button'] } })
const EMPTY = onlyFields({ view: REFERENCE }, { text: TEXT, actions: listOf(EMPTY_ACTION) })

const THEME = onlyFields({ id: NAME, title: TEXT }, { light: { type: 'object' }, dark: { type: 'object' } })

export const CONTRIBUTES_SCHEMA: Schema = onlyFields(
  {},
  {
    ribbon: listOf(RIBBON_ITEM),
    containers: listOf(CONTAINER),
    views: listOf(VIEW),
    widgets: listOf(WIDGET),
    empty: listOf(EMPTY),
    quickActions: listOf(running({ title: TEXT, icon: TEXT, container: REFERENCE })),
    topActions: listOf(ICONED),
    status: listOf(onlyFields({ id: NAME, query: NAME }, { view: REFERENCE, icon: TEXT })),
    newWork: listOf(onlyFields({ command: NAME, title: TEXT, hint: TEXT, yes: TEXT })),
    needsYou: NAME,
    search: onlyFields({ query: NAME, title: TEXT, icon: TEXT }),
    sessions: onlyFields({ facts: NAME }, { agents: NAME }),
    announce: listOf(NAME),
    refreshOn: listOf(NAME),
    themes: listOf(THEME),
  },
)
