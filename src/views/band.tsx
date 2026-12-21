import type { ElementTable, RenderSurface } from 'claude-code'

import type { ForgeReport, LensState } from '../../types'
import { CONDUCTOR } from '../state/report'

export const ACCENT = 'suggestion'

type Table = Pick<ElementTable<'terminal'>, 'Box' | 'Text'> & Partial<Pick<ElementTable<'terminal'>, 'Link'>>
  & Partial<Pick<ElementTable<'desktop'>, 'Svg'>>
export type Ui = { surface: RenderSurface; t: Table; columns?: number }

export type Call = { key: string; ask: string }

export const latest = (state: LensState, key: string): ForgeReport | undefined =>
  key === CONDUCTOR ? state.conductor : state.lanes[key]

export const calls = (state: LensState): Call[] =>
  state.needsYou.flatMap(key => {
    const report = latest(state, key)
    return report ? [{ key, ask: report.ask ?? report.title }] : []
  })
