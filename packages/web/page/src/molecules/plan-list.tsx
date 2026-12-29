import { Accordion, AccordionHeader, AccordionItem, AccordionPanel } from '@fluentui/react-components'
import { CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular } from '@fluentui/react-icons'

import type { PlanStep } from '../domain/chat'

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
          <ul>
            {steps.map(({ content, status }) => {
              const Icon = ICONS[status] ?? CircleRegular
              return <li key={content}><Icon aria-label={status} title={status} />{content}</li>
            })}
          </ul>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
