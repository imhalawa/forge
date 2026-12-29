import type { Empty, Run, View } from '@imhalawa/forge-sdk/contributes'

import type { Added } from './contributions'

export type Running =
  | { method: 'open'; address: string }
  | { method: 'command'; name: string; address?: string; provider?: string }

export const appliesTo = (view: Added<View>, current: string): boolean =>
  !view.pages || view.pages.includes(current)

export const emptyFor = (view: string, empty: Added<Empty>[]): Added<Empty>[] =>
  empty.filter(entry => entry.view === view)

export const runAt = (run: Run & { provider?: string }, address: string | undefined): Running =>
  'address' in run
    ? { method: 'open', address: run.address }
    : { method: 'command', name: run.command, address, provider: run.provider }
