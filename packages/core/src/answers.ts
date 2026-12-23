import type { Answered } from '@imhalawa/forge-sdk/core-types'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import { toProblem } from '@imhalawa/forge-sdk/problem'
import { checkedAgainst } from './catalog'

export const addressesOrNone = (addresses: string[]): (string | undefined)[] =>
  addresses.length > 0 ? addresses : [undefined]

export const failedFor = (by: string, addresses: string[], error: unknown): Answered[] => {
  const problem = toProblem(error).toShape()
  return addressesOrNone(addresses).map(address => ({ address, by, problem }))
}

export const checkedAnswer = (definition: Definition, by: string, address?: string, given: Answered = {}): Answered => {
  if (given.problem) return { address, by, problem: given.problem }
  try {
    const what = `${by} answering ${definition.name}`
    const value = checkedAgainst(definition.output, given.value, 'invalid-answer', what)
    return { address, by, value }
  } catch (error) {
    return { address, by, problem: toProblem(error).toShape() }
  }
}
