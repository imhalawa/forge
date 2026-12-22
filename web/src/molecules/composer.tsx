import { Textarea } from '@fluentui/react-components'
import { SendRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { Tool } from '../atoms/tool'

const draftKey = (chat: string) => `forge-draft:${chat}`

export const Composer = ({ chat, isBusy, onSend }: { chat: string; isBusy: boolean; onSend: (text: string) => Promise<boolean> }) => {
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey(chat)) ?? '')
  const write = (next: string) => { sessionStorage.setItem(draftKey(chat), next); setText(next) }
  const send = async () => {
    const sent = text.trim()
    if (sent && !isBusy && await onSend(sent)) write('')
  }
  return (
    <div className="composer">
      <Textarea
        value={text} rows={2} resize="none" aria-label="Message to Claude" placeholder="Message Claude" onChange={(_event, data) => write(data.value)} textarea={{ readOnly: isBusy }}
        onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send() } }}
      />
      <Tool icon={<SendRegular />} label="Send to this chat" keys="Enter, Shift+Enter for a new line" isMain isDisabled={isBusy || !text.trim()} onPress={() => { void send() }} />
    </div>
  )
}
