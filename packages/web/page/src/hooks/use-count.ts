import { countProblem } from '../domain/drawable-rows'
import { useAsked } from './use-asked'

type Count = { amount: number; text?: string }

export const useCount = (query: string | undefined, address: string) => {
  const asked = useAsked<Count>(query ? 'request' : undefined, { name: query, address }, true)
  const isBroken = asked.problem !== undefined
    || (asked.value !== undefined && countProblem(asked.value) !== undefined)
  return { count: isBroken ? undefined : asked.value, isBroken }
}
