import type { Definition } from '@imhalawa/forge-sdk/definition'
import { agentDefinitions } from './agent'
import { changeDefinitions } from './change'
import { codeDefinitions } from './code'
import { deliveryDefinitions } from './delivery'
import { deployDefinitions } from './deploy'
import { otherDefinitions } from './other'
import { reviewDefinitions } from './review'
import type { ValueOf } from './shapes'
import { treeDefinitions } from './tree'
import { workDefinitions } from './work'

const known = [
  ...treeDefinitions,
  ...workDefinitions,
  ...changeDefinitions,
  ...deployDefinitions,
  ...codeDefinitions,
  ...agentDefinitions,
  ...deliveryDefinitions,
  ...reviewDefinitions,
  ...otherDefinitions,
]

type Known = (typeof known)[number]
type Named<Name extends Known['name']> = Extract<Known, { name: Name }>

export type InputOf<Name extends Known['name']> = ValueOf<NonNullable<Named<Name>['input']>>

export const catalog: Definition[] = known

export { COMMAND_SECONDS, type ValueOf } from './shapes'
