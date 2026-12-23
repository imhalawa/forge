import type { Schema } from '@imhalawa/forge-sdk/json-schema'

const TEXT: Schema = { type: 'string', minLength: 1 }
const TEXTS: Schema = { type: 'array', items: TEXT }
const NAME: Schema = { type: 'string', pattern: '^[a-z][a-z0-9-]*$' }
const WEB_ADDRESS: Schema = { type: 'string', pattern: '^https?://' }

const onlyFields = (required: Record<string, Schema>, optional: Record<string, Schema> = {}): Schema => ({
  type: 'object',
  required: Object.keys(required),
  properties: { ...required, ...optional },
  additionalProperties: false,
})

export const MANIFEST_SCHEMA: Schema = onlyFields(
  {
    id: NAME,
    name: TEXT,
    version: TEXT,
    description: TEXT,
    author: onlyFields({ name: TEXT }, { url: WEB_ADDRESS }),
    icon: TEXT,
    minForgeVersion: { type: 'string', pattern: '^[0-9]+\\.[0-9]+\\.[0-9]+$' },
    uses: onlyFields({ programs: TEXTS, websites: TEXTS }),
    offers: TEXTS,
  },
  {
    run: TEXTS,
    runsIn: TEXT,
    views: { type: 'array', items: onlyFields({ id: NAME, title: TEXT, icon: TEXT }) },
    answersForOthers: { type: 'object', additionalProperties: TEXTS },
    asks: TEXTS,
    sends: TEXTS,
    listensTo: TEXTS,
    skills: TEXT,
    agentTools: TEXTS,
  },
)

export const SETTINGS_SCHEMA: Schema = {
  type: 'object',
  required: ['type', 'properties'],
  properties: { type: { enum: ['object'] }, properties: { type: 'object' } },
}

export const CONTRACTS_SCHEMA: Schema = {
  type: 'array',
  items: {
    type: 'object',
    required: ['id', 'kind', 'about'],
    properties: {
      id: NAME,
      kind: { enum: ['read', 'action', 'event'] },
      about: TEXT,
      input: { type: 'object' },
      output: { type: 'object' },
      timeoutSeconds: { type: 'integer', minimum: 1 },
    },
  },
}
