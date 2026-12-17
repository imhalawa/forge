export type DropdownOption = { value: string; label: string }

export type DropdownProps = {
  id: string
  value: string
  options: readonly DropdownOption[]
  onPick: (value: string) => unknown
  label?: string
}
