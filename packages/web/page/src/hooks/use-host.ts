import { useEffect } from 'react'

import type { Active } from '../domain/active'
import type { Panes } from '../domain/shell'
import { actives, host, panes } from '../domain/shell-stores'

type Given = Required<typeof host> & { panes: Panes; active: Active }

export const useHost = ({ panes: shown, active, ...given }: Given) => {
  Object.assign(host, given)
  const { left, right, bottom } = shown
  const { address, work } = active
  useEffect(() => panes.set('all', { left, right, bottom }), [left, right, bottom])
  useEffect(() => actives.set('all', { address, work }), [address, work])
}
