export type DropdownOption = { value: string; label: string; icon?: string; meta?: string }

export type DropdownProps = {
  id: string
  value: string
  options: DropdownOption[]
  open: boolean
  onToggle: () => unknown
  onPick: (value: string) => unknown
  at?: { top: number; left: number }
}
