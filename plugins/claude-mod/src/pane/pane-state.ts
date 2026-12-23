import type { DrawnNode } from '../domain/tree-rows'

type State = {
  roots: DrawnNode[]
  folds: Record<string, boolean>
  lastEventId?: number
  isCoreDown: boolean
  problem?: string
}

export const state: State = {
  roots: [],
  folds: {},
  isCoreDown: false,
}
