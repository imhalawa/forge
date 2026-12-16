import type { Surface } from './surface'

/** One component, two implementations: the terminal one draws text, the desktop one every surface that draws graphics. */
export const bySurface = <P, T, D>(terminal: (k: Surface, p: P) => T, desktop: (k: Surface, p: P) => D) =>
  (k: Surface, p: P): T | D => (k.can.draw ? desktop(k, p) : terminal(k, p))
