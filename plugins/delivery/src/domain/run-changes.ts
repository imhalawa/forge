import type { Schema } from '@imhalawa/forge-sdk/json-schema'

const REGISTRY = require('../../assets/registry.schema.json') as Schema
const DEFINITIONS = REGISTRY.$defs!
const PLAN_FACTS: readonly string[] = ['pr', 'subTask', 'repo', 'base', 'dependsOn', 'slug']

const text: Schema = { type: 'string' }

const closed = (required: string[], properties: Record<string, Schema>): Schema => ({
  type: 'object',
  additionalProperties: false,
  required,
  properties,
})

const orNothing = (schema: Schema): Schema => ({ ...schema, type: [schema.type as string, 'null'] })

const { id, ...laneFields } = DEFINITIONS.lane!.properties!
const rowFields = Object.entries(DEFINITIONS.row!.properties!)
  .filter(([name]) => !PLAN_FACTS.includes(name))
  .map(([name, schema]) => [name, orNothing(schema)])

const described = (description: string, schema: Schema): Schema => ({ ...schema, description })
const recorded = (name: string, description: string): Schema => described(description, REGISTRY.properties![name]!)

const partChange = closed(['pr', 'changes'], { pr: text, changes: closed([], Object.fromEntries(rowFields)) })
const laneChange = closed(['id', 'changes'], { id: id!, changes: closed([], laneFields) })

export const RUN_CHANGES: Schema = {
  ...closed([], {
    plan: described('The whole plan. It replaces the one before.', DEFINITIONS.plan!),
    changePart: described('Fields to change on one part of the plan. Null removes one.', partChange),
    lane: described('One whole lane, added or replaced.', DEFINITIONS.lane!),
    changeLane: described('Fields to change on one lane.', laneChange),
    deploy: recorded('deploy', 'Deploys nothing else follows, by sub-task and environment.'),
    verify: recorded('verify', 'Whether a criterion of the plan held, by its index.'),
    cleanup: recorded('cleanup', 'What was cleaned up, by sub-task.'),
    gaps: recorded('gaps', 'Pieces the plan missed, by number.'),
  }),
  $defs: DEFINITIONS,
}
