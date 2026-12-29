import { Button } from '@fluentui/react-components'
import { DesktopRegular } from '@fluentui/react-icons'
import { useState } from 'react'

export const DesktopAllow = () => {
  const [permission, setPermission] = useState('Notification' in window ? Notification.permission : 'denied')
  if (permission === 'granted') return <span className="muted">Desktop notifications are on</span>
  if (permission === 'denied') return <span className="muted">Your browser blocks desktop notifications</span>
  return (
    <Button icon={<DesktopRegular />} onClick={() => void Notification.requestPermission().then(setPermission)}>
      Allow desktop notifications
    </Button>
  )
}
