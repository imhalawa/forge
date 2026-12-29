import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, List, ListItem } from '@fluentui/react-components'
import {
  CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular, DismissCircleRegular,
} from '@fluentui/react-icons'

import { Markdown } from '@imhalawa/forge-web/ui'

import { toolName } from '../domain/chat'
import { type CallState, labelOf, type ShownCall } from '../domain/chat-thread'

const LOOKS = {
  done: { Icon: CheckmarkCircleRegular, tone: 'good', words: 'Done' },
  failed: { Icon: DismissCircleRegular, tone: 'bad', words: 'Failed' },
  running: { Icon: CircleHalfFillRegular, tone: 'active', words: 'Running' },
  left: { Icon: CircleRegular, tone: 'muted', words: 'No result' },
} satisfies Record<CallState, object>

const SIGNS: Record<string, string> = { '+': 'added', '-': 'removed', '@': 'hunk' }

const Patch = ({ lines }: { lines: string[] }) => (
  <pre className="tool-patch">
    {lines.map((line, index) => <span key={index} className={SIGNS[line[0] ?? '']}>{line || ' '}</span>)}
  </pre>
)

export const ToolCard = ({ call }: { call: ShownCall }) => {
  const { state } = call
  const { Icon, tone, words } = LOOKS[state]
  const { plannedText } = call
  const hasMore = Boolean(call.output || call.patch || call.questions || plannedText)
  return (
    <Accordion className="tool-card" collapsible
      defaultOpenItems={state === 'failed' || call.questions || plannedText ? [call.id] : []}>
      <AccordionItem value={call.id} disabled={!hasMore}>
        <AccordionHeader size="small" expandIconPosition="end">
          <Icon className={`standing-icon ${tone}`} fontSize={16} aria-label={words} title={words} />
          <strong>{plannedText ? 'Plan' : toolName(call.tool ?? '')}</strong>
          <span className="code-text muted cut" title={call.text}>{labelOf(call.text)}</span>
          {state === 'failed' && <span className="bad">{plannedText ? 'Sent back' : 'Failed'}</span>}
        </AccordionHeader>
        <AccordionPanel collapseMotion={null}>
          {plannedText && <Markdown text={plannedText} />}
          {plannedText && !call.isDone && (
            <p className="muted">Approve it or send it back in the agent’s own terminal.</p>
          )}
          {call.output && <pre className="tool-output" tabIndex={0}>{call.output}</pre>}
          {call.patch && <Patch lines={call.patch} />}
          {call.questions?.map(({ question, options }) => (
            <div key={question}>
              <p>{question}</p>
              <List>{options.map(option => <ListItem key={option}>{option}</ListItem>)}</List>
            </div>
          ))}
          {call.questions && !call.isDone && <p className="muted">Answer this in the agent’s own terminal.</p>}
          {call.isCut && <p className="muted">Cut short here. The full result is in the agent’s own session.</p>}
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
