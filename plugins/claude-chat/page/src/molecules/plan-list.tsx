import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, List, ListItem } from '@fluentui/react-components'
import { CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular } from '@fluentui/react-icons'

import type { PlanStep } from '@imhalawa/forge-sdk/work/session-chat'

const ICONS: Record<string, typeof CircleRegular> = {
  completed: CheckmarkCircleRegular,
  in_progress: CircleHalfFillRegular,
}

const DONE = 'completed'

export const PlanList = ({ steps }: { steps: PlanStep[] }) => {
  const done = steps.filter(step => step.status === DONE).length
  return (
    <Accordion className="plan" collapsible>
      <AccordionItem value="plan">
        <AccordionHeader size="small">Plan, {done} of {steps.length} done</AccordionHeader>
        <AccordionPanel collapseMotion={null}>
          <List className="plan-steps">
            {steps.map(({ content, status }) => {
              const Icon = ICONS[status] ?? CircleRegular
              return <ListItem key={content}><Icon aria-label={status} title={status} />{content}</ListItem>
            })}
          </List>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
