import {
  CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular, DismissCircleRegular, PersonRegular,
} from '@fluentui/react-icons'
import { type Standing as StandingName, STANDING_WORDS } from '@imhalawa/forge-sdk/work/work-item'

const LOOKS = {
  failed: { Icon: DismissCircleRegular, tone: 'bad' },
  needsYou: { Icon: PersonRegular, tone: 'attention' },
  working: { Icon: CircleHalfFillRegular, tone: 'active' },
  finished: { Icon: CheckmarkCircleRegular, tone: 'good' },
  waiting: { Icon: CircleRegular, tone: 'muted' },
} as const

type Props = { standing: StandingName; words?: string; reason?: string }

export const StandingIcon = ({ standing, words = STANDING_WORDS[standing] }: Props) => {
  const { Icon, tone } = LOOKS[standing]
  return <Icon className={`standing-icon ${tone}`} fontSize={16} aria-label={words} title={words} />
}

export const Standing = ({ standing, words = STANDING_WORDS[standing], reason }: Props) => {
  const { Icon, tone } = LOOKS[standing]
  const isLoud = standing === 'failed' || standing === 'needsYou'
  return (
    <span className="standing">
      <Icon className={`standing-icon ${tone}`} fontSize={16} aria-hidden="true" />
      <span className="standing-words">
        <span className={isLoud ? tone : undefined}>{words}</span>
        {reason && reason !== words && <span className="muted">{reason}</span>}
      </span>
    </span>
  )
}
