import { Table, TableBody, TableCell, TableRow } from '@fluentui/react-components'
import { DismissCircleRegular } from '@fluentui/react-icons'

import { clockOrDay } from '../domain/clock'
import type { Told } from '../domain/history'

export const Activity = ({ told }: { told: Told[] }) => (
  <>
    <Table size="small" className="log" aria-label="Activity">
      <TableBody>
        {told.map(({ id, at, text, isFailed }) => (
          <TableRow key={id}>
            <TableCell><span className="code-text muted">{clockOrDay(at)}</span></TableCell>
            <TableCell>
              <span className="with-icon">
                <span className="log-mark">
                  {isFailed && <DismissCircleRegular className="bad" fontSize={16} aria-label="Failed" />}
                </span>
                <span className="wrap">{text}</span>
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    {told.length === 0 && <p className="muted panel-words">Nothing happened yet.</p>}
  </>
)
