import { Problem } from '@imhalawa/forge-sdk'

type Waiting = {
  resolve: (result: unknown) => void
  reject: (problem: Problem) => void
}

export const waitingTools = new Map<number, Waiting>()
