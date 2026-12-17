export type Chip = { id: string; icon?: any; label: string; active: boolean; onToggle: () => unknown
  /** Key into `options.letters`: the terminal's hotkey for the chip. */
  letter?: string }
export type ChipsProps = { id: string; chips: Chip[] }
