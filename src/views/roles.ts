import type { RenderElement, RenderSurface } from 'claude-code'

import type { ForgeReport } from '../../types'
import { type ColorRole, type IconName, makeKit, NERD_ICONS, RUN_STATES } from '../kit'
import { ACCENT, type Ui } from './band'

import type { Role } from './role'
export type { Role }
export type { IconName }

export const KIT_ROLE: Record<Role, ColorRole> = { you: 'warning', progress: 'accent', done: 'success', merged: 'merged', failed: 'danger', muted: 'muted' }

const THEME_LINK = { color: { info: ACCENT } }

export const kitOf = (ui: Ui) => makeKit(ui.t, ui.surface, ui.surface === 'terminal' ? { tokens: THEME_LINK } : {})

export const roleColor = (ui: Ui, role: Role): string => kitOf(ui).tokens.color[KIT_ROLE[role]]

const nerdIcon = (name: string): string | undefined => (NERD_ICONS as Record<string, string>)[name]

export const glyph = (name: IconName, surface: RenderSurface, table: Ui['t'], role?: Role): RenderElement =>
  kitOf({ surface, t: table }).Icon({ id: name, name, glyph: nerdIcon(name), ...(role ? { role: KIT_ROLE[role] } : {}) }) as RenderElement

export const runIcon = (state: NonNullable<ForgeReport['state']>, ui: Ui): RenderElement => {
  const run = RUN_STATES[state]
  return kitOf(ui).Icon({ id: `run:${state}`, name: run.icon, alt: run.alt, role: run.role, glyph: nerdIcon(run.icon) ?? run.glyph }) as RenderElement
}
