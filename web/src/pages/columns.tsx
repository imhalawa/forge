import type { ReactNode } from 'react'

export const Columns = ({ label, list, children, aside, isChosen, isFull }: { label: string; list: ReactNode; children: ReactNode; aside?: ReactNode; isChosen: boolean; isFull?: boolean }) => (
  <div className={`columns ${isChosen ? 'chosen' : ''} ${aside ? 'with-aside' : ''} ${isFull ? 'full' : ''}`}>
    <nav aria-label={label}>{list}</nav>
    <main>{children}</main>
    {aside && <aside>{aside}</aside>}
  </div>
)
