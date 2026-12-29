import { Button } from '@fluentui/react-components'
import { ChatRegular } from '@fluentui/react-icons'

export const ChatDock = ({ name, onOpen }: { name?: string; onOpen: () => void }) => {
  const words = name ? `Open chat: ${name}` : 'Open chat'
  return (
    <div className="chat-dock">
      <Button className="button" onClick={onOpen} aria-label={words}>
        <ChatRegular className="chat-bubble" fontSize={24} aria-hidden="true" />
        <span className="cut">{words}</span>
      </Button>
    </div>
  )
}
