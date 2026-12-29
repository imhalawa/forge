import type { Contributions } from '../domain/contributions'
import { useReveal } from './use-reveal'
import { useRun } from './use-run'

type Here = {
  current: string
  address?: string
  reviewer?: string
  onChat: (address: string) => void
}

export const useContributed = (added: Contributions, here: Here, open: Parameters<typeof useReveal>[1]) => {
  const { views, quickActions, empty } = added
  return {
    rows: { views, quickActions, empty, ...here },
    top: useRun(here.onChat, here.address),
    reveal: useReveal(added, open),
  }
}
