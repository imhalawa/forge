import { MessageBar, MessageBarBody } from '@fluentui/react-components'

export const Notice = ({ text, intent = 'error' }: { text: string; intent?: 'error' | 'info' | 'warning' }) => (text
  ? <MessageBar intent={intent} layout="multiline"><MessageBarBody className="lines-kept">{text}</MessageBarBody></MessageBar>
  : null)
