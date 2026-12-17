export type DropdownOption = { value: string; label: string; icon?: string; meta?: string }

export type DropdownProps = {
  id: string
  value: string
  options: DropdownOption[]
  open: boolean
  onToggle: () => unknown
  onPick: (value: string) => unknown
  /** Key into `options.letters`: the terminal's hotkey for the trigger. */
  letter?: string
  at?: { top: number; left: number }
}
