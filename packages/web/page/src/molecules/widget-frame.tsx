import type { HTMLAttributes, ReactNode } from 'react'

type Props = { title: string; actions?: ReactNode; header?: HTMLAttributes<HTMLElement>; children: ReactNode }

export const WidgetFrame = ({ title, actions, header, children }: Props) => (
  <section className="island" aria-label={title}>
    <header className="section first" {...header}>
      <h2 className="cut">{title}</h2>
      <span className="push" />
      {actions}
    </header>
    <div className="grid-body">{children}</div>
  </section>
)
