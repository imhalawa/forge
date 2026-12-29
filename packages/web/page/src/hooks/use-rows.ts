import type { View } from '@imhalawa/forge-sdk/contributes'
import type { DrawnNode } from '@imhalawa/forge-sdk/work/tree-node'

import type { Added } from '../domain/contributions'
import { unreadable } from '../domain/drawable-rows'
import { useAsked } from './use-asked'

export const useRows = (view: Added<View>, address?: string, isAsked = true) => {
  const params = { name: view.rows, address: view.key, ...(address ? { input: { address } } : {}) }
  const rows = useAsked<{ roots: DrawnNode[] }>(isAsked ? 'request' : undefined, params, true)
  const undrawable = rows.value && unreadable(rows.value)
  const roots = rows.value && !undrawable ? rows.value.roots : undefined
  return { roots, problem: rows.problem ?? undrawable, reload: rows.reload }
}
