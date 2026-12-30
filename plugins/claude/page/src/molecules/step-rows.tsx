import { Table, TableBody, TableCell, TableRow } from '@fluentui/react-components'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import { clockOrDay } from '@imhalawa/forge-web/ui'

import { type ChatStep, toolName } from '@imhalawa/forge-sdk/work/session-chat'

export const StepRows = ({ chat, steps }: { chat?: Session; steps: ChatStep[] }) => (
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
