import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'

import { openers, rowActions } from '../domain/module-views'
import { usePageViews } from './use-page-views'

export const useRowActions = () => {
  const views = usePageViews()
  return {
    isOpenable: (address: string) => openers(views, address).length > 0,
    withOpeners: (actions: NodeAction[], address: string) => rowActions(actions, address, views),
  }
}
