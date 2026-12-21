import type { RenderElement, RenderSurface } from 'claude-code'

import type { ForgeReport } from '../../types'
import { type ColorRole, type IconName, makeKit, RUN_STATES } from '../kit'
import { ACCENT, type Ui } from './band'

import type { Role } from './role'
export type { Role }
export type { IconName }

export const KIT_ROLE: Record<Role, ColorRole> = { you: 'warning', progress: 'accent', done: 'success', merged: 'brand', failed: 'danger', muted: 'muted' }

const THEME_LINK = { color: { info: ACCENT } }

export const kitOf = (ui: Ui) => makeKit(ui.t, ui.surface, ui.surface === 'terminal' ? { tokens: THEME_LINK } : {})

export const roleColor = (ui: Ui, role: Role): string => kitOf(ui).tokens.color[KIT_ROLE[role]]

export const glyph = (name: IconName, surface: RenderSurface, table: Ui['t'], role?: Role): RenderElement =>
  kitOf({ surface, t: table }).Icon({ id: name, name, ...(role ? { role: KIT_ROLE[role] } : {}) }) as RenderElement

export const runIcon = (state: NonNullable<ForgeReport['state']>, ui: Ui): RenderElement => {
  const run = RUN_STATES[state]
  return kitOf(ui).Icon({ id: `run:${state}`, name: run.icon, alt: run.alt, role: run.role, glyph: run.glyph }) as RenderElement
}
