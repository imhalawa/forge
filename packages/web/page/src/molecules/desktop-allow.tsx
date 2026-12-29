import { DesktopRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { PressButton } from '../atoms/press-button'

export const DesktopAllow = () => {
  const [permission, setPermission] = useState('Notification' in window ? Notification.permission : 'denied')
  if (permission === 'granted') return <span className="muted">Desktop notifications are enabled</span>
  if (permission === 'denied') return (
    <span className="muted">Desktop notifications are blocked. Allow them in your browser settings.</span>
  )
  return (
    <PressButton icon={<DesktopRegular fontSize={16} aria-hidden="true" />}
      onPress={() => void Notification.requestPermission().then(setPermission)}>
      Allow desktop notifications
    </PressButton>
  )
}
