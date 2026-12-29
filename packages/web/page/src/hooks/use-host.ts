import { useEffect } from 'react'

import type { Panes } from '../domain/shell'
import { host, panes } from '../domain/shell-stores'

type Given = Required<typeof host> & { panes: Panes }

export const useHost = ({ panes: shown, ...given }: Given) => {
  Object.assign(host, given)
  const { left, right, bottom } = shown
  useEffect(() => panes.set('all', { left, right, bottom }), [left, right, bottom])
}
