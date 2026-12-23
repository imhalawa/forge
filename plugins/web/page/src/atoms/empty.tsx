import type { ReactNode } from 'react'

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty">
    <h1>{title}</h1>
    {children && <p className="muted">{children}</p>}
  </div>
)
