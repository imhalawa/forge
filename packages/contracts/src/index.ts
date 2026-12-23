import type { Contract } from '../../core/src/contract-book'
import { agentContracts } from './agent'
import { changeContracts } from './change'
import { codeContracts } from './code'
import { deliveryContracts } from './delivery'
import { deployContracts } from './deploy'
import { otherContracts } from './other'
import { reviewContracts } from './review'
import { treeContracts } from './tree'
import { workContracts } from './work'

export const contracts: Contract[] = [
  ...treeContracts,
  ...workContracts,
  ...changeContracts,
  ...deployContracts,
  ...codeContracts,
  ...agentContracts,
  ...deliveryContracts,
  ...reviewContracts,
  ...otherContracts,
]
