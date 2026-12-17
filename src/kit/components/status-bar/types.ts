export type StatusItem = { id: string; icon: any; label: string }
export type StatusBarProps = { id: string; items: StatusItem[]; note: string; trailing?: any; pinned: boolean }
