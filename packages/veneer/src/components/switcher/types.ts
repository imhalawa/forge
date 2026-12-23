export type SwitcherOption = { value: string; label: string }
export type SwitcherProps = { id: string; options: readonly SwitcherOption[]; value: string; onChange: (value: string) => unknown }
