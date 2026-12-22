import { ChatOffRegular, CheckmarkCircleRegular, CircleHalfFillRegular, PersonAlertRegular } from '@fluentui/react-icons'

import type { ChatSummary } from '../../../types'

const LOOKS = {
  working: { icon: CircleHalfFillRegular, label: 'Working', tone: 'now' },
  waiting: { icon: PersonAlertRegular, label: 'Waits on you', tone: 'you' },
  idle: { icon: CheckmarkCircleRegular, label: 'Ready', tone: 'good' },
} as const

export const chatLabel = (chat?: ChatSummary) => (chat ? LOOKS[chat.state].label : 'Older forge')

export const ChatIcon = ({ chat }: { chat?: ChatSummary }) => {
  const { icon: Icon, tone } = chat ? LOOKS[chat.state] : { icon: ChatOffRegular, tone: '' }
  return <Icon className={`node-icon ${tone}`} fontSize={20} aria-label={chatLabel(chat)} title={chatLabel(chat)} />
}
