import { waitingOn } from '@imhalawa/forge-sdk/work/needs'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import type { WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import type { Contributions } from '../domain/contributions'
import { useNeedsYou } from './use-needs-you'
import { useReveal } from './use-reveal'
import { useRun } from './use-run'

type Here = {
  current: string
  address?: string
  onChat: (address: string) => void
}

type Shell = { tasks: WorkItem[]; sessions: Session[]; open: Parameters<typeof useReveal>[1] }

export const useContributed = (added: Contributions, here: Here, { tasks, sessions, open }: Shell) => {
  const { views, quickActions, empty } = added
  const { needs, asking, amount } = waitingOn(tasks, sessions)
  const shown = [...asking, ...needs.map(need => need.item)].map(one => one.address)
  const addedNeeds = useNeedsYou(added.needsYou, shown)

  return {
    rows: { views, quickActions, empty, ...here },
    top: useRun(here.onChat, here.address),
    reveal: useReveal(added, open),
    addedNeeds,
    waiting: amount + addedNeeds.length,
  }
}
