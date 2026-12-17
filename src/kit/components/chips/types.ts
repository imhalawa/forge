export type Chip = { id: string; icon?: any; label: string; active: boolean; onToggle: () => unknown
  letter?: string }
export type ChipsProps = { id: string; chips: Chip[] }
