import { AlertRegular, DismissRegular } from '@fluentui/react-icons'
import { useEffect, useRef, useState } from 'react'

import { IconButton } from '../atoms/press-button'
import type { Told } from '../domain/history'

const MOST_SHOWN = 3

type Props = { announcements: Told[]; onOpen: (told: Told) => void }

const showOnDesktop = (told: Told, onOpen: () => void) => {
  const isAway = document.hidden || !document.hasFocus()
  if (!isAway || !('Notification' in window) || Notification.permission !== 'granted') return
  const notification = new Notification('Forge', { body: told.text, tag: String(told.id) })
  notification.onclick = () => {
    focus()
    onOpen()
    notification.close()
  }
}

export const Toasts = ({ announcements, onOpen }: Props) => {
  const seen = useRef(new Set<number>())
  const [shown, setShown] = useState<Told[]>([])
  const close = (id: number) => setShown(before => before.filter(told => told.id !== id))

  useEffect(() => {
    const fresh = announcements.filter(told => !seen.current.has(told.id))
    if (fresh.length === 0) return
    fresh.forEach(told => {
      seen.current.add(told.id)
      showOnDesktop(told, () => onOpen(told))
    })
    setShown(before => [...fresh.toReversed(), ...before].slice(0, MOST_SHOWN))
  }, [announcements, onOpen])

  return (
    <div className="toasts" role="status">
      {shown.map(told => (
        <div key={told.id} className="toast">
          <button type="button" className="list-row" onClick={() => { close(told.id); onOpen(told) }}>
            <AlertRegular fontSize={16} aria-hidden="true" /><span>{told.text}</span>
          </button>
          <IconButton icon={<DismissRegular fontSize={16} />} label="Close" onPress={() => close(told.id)} />
        </div>
      ))}
    </div>
  )
}
