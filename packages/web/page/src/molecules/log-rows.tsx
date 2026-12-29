import { Table, TableBody, TableCell, TableRow } from '@fluentui/react-components'
import { DismissCircleRegular } from '@fluentui/react-icons'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import { type ChatStep, clockOrDay, toolName } from '../domain/chat'
import type { Told } from '../domain/history'

export const Steps = ({ chat, steps }: { chat?: Session; steps: ChatStep[] }) => (
  <>
    {chat && <p className="log-head muted">Steps of “{chat.node.label}”, newest first</p>}
    <Table size="small" className="log steps-log" aria-label="Steps">
      <TableBody>
        {steps.toReversed().map(({ at, tool, about }, index) => (
          <TableRow key={index}>
            <TableCell><span className="code-text muted">{clockOrDay(at)}</span></TableCell>
            <TableCell>{toolName(tool)}</TableCell>
            <TableCell><span className="code-text wrap">{about}</span></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    {steps.length === 0 && <p className="muted panel-words">{chat ? 'No steps yet.' : 'No agent is chosen.'}</p>}
  </>
)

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
