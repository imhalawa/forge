import { BotRegular, ErrorCircleRegular, PersonRegular, SendRegular } from '@fluentui/react-icons'

import { Time } from '../atoms/time'
import { Markdown } from './markdown'

export const Message = ({ isYours, text, at, status }: { isYours: boolean; text: string; at?: number; status?: 'sending' | 'refused' }) => (
  <article className={isYours ? 'message yours' : 'message'}>
    <header>
      {isYours ? <PersonRegular fontSize={16} /> : <BotRegular fontSize={16} />}
      <strong>{isYours ? 'You' : 'Claude'}</strong>
      {status === 'sending' && <span className="status"><SendRegular fontSize={16} />On its way</span>}
      {status === 'refused' && <span className="status removed"><ErrorCircleRegular fontSize={16} />Not taken by the chat</span>}
      <span className="push" />
      {at !== undefined && <Time at={at} />}
    </header>
    <Markdown text={text} />
  </article>
)
