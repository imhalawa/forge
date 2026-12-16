export type StatusItem = { id: string; icon: any; label: string }
export type StatusBarProps = { id: string; items: StatusItem[]; note: string; /** At the very end, after the note: a toggle such as watch mode. */ trailing?: any; pinned: boolean }
