import { Link } from '@fluentui/react-components'
import type { Empty, Run } from '@imhalawa/forge-sdk/contributes'

import type { Added } from '../domain/contributions'
import { PressButton } from '../atoms/press-button'

export const EmptyContent = ({ entries, onRun }: { entries: Added<Empty>[]; onRun: (run: Run) => void }) => {
  if (entries.length === 0) return <p className="muted panel-words">Nothing here yet</p>
  return (
    <div className="empty-content panel-words">
      {entries.map(({ key, text, actions }) => (
        <div key={key}>
          {text && <p className="muted">{text}</p>}
          {actions?.map(action => (action.as === 'button'
            ? <PressButton key={action.title} onPress={() => onRun(action)}>{action.title}</PressButton>
            : (
              <Link key={action.title} as="button" className="text-link" onClick={() => onRun(action)}>
                {action.title}
              </Link>
            )))}
        </div>
      ))}
    </div>
  )
}
