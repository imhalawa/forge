import type { ReactNode } from 'react'

export const ListRow = ({ href, isShown, icon, title, detail, children }: { href: string; isShown: boolean; icon?: ReactNode; title: string; detail?: string; children?: ReactNode }) => (
  <a className="list-row" href={href} aria-current={isShown ? 'page' : undefined} title={title}>
    {icon}
    <span className="list-text"><span className="one-line">{title}</span>{detail && <span className="one-line muted">{detail}</span>}</span>
    {children}
  </a>
)
