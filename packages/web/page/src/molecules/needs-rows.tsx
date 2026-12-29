import { Link, Table, TableBody, TableCell, TableRow } from '@fluentui/react-components'
import type { ReactNode } from 'react'

import { StandingIcon } from '../atoms/standing'

export type NeedRow = { key: string; title: string; why?: string; href?: string; action: ReactNode }

export const NeedsRows = ({ rows }: { rows: NeedRow[] }) => (
  <Table className="needs-table" aria-label="Needs you">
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
