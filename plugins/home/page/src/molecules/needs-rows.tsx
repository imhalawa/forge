import { Link, Table, TableBody, TableCell, TableRow } from '@fluentui/react-components'
import { StandingIcon } from '@imhalawa/forge-web/ui'
import type { ReactNode } from 'react'

export type NeedRow = { key: string; title: string; why?: string; href?: string; action: ReactNode }

export const NeedsRows = ({ rows }: { rows: NeedRow[] }) => (
  <Table className="home-needs" aria-label="Needs your action">
    <TableBody>
      {rows.map(({ key, title, why, href, action }) => (
        <TableRow key={key}>
          <TableCell><StandingIcon standing="needsYou" /></TableCell>
          <TableCell>
            <span className="two-lines">
              {href ? <Link href={href}>{title}</Link> : <span>{title}</span>}<span className="muted">{why}</span>
            </span>
          </TableCell>
          <TableCell>{action}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)
