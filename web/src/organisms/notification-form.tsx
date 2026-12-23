import { Switch } from '@fluentui/react-components'
import { AlertOnRegular, AlertRegular, DesktopRegular, WindowConsoleRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { isMuted, NOTIFICATIONS, type Place } from '../../../src/state/notifications'
import { Tool } from '../atoms/tool'
import { desktopPermission } from '../library/desktop'
import type { SectionProps } from '../library/settings'

const PLACES: { place: Place; label: string; icon: typeof AlertRegular }[] = [
  { place: 'app', label: 'Forge app', icon: AlertRegular },
  { place: 'desktop', label: 'Desktop', icon: DesktopRegular },
  { place: 'terminal', label: 'Terminal', icon: WindowConsoleRegular },
]

export const NotificationForm = ({ config, act }: SectionProps) => {
  const [permission, setPermission] = useState(desktopPermission)
  const allow = () => { void Notification.requestPermission().then(setPermission) }
  return (
    <div className="form card">
      <table className="switches">
        <thead>
          <tr>
            <th scope="col">Tell me when</th>
            {PLACES.map(({ place, label, icon: Icon }) => (
              <th key={place} scope="col"><span><Icon fontSize={20} />{label}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NOTIFICATIONS.map(({ topic, label, places }) => (
            <tr key={topic}>
              <th scope="row">{label}</th>
              {PLACES.map(({ place, label: where }) => (
                <td key={place}>
                  {places.includes(place) && (
                    <Switch
                      aria-label={`${label}, ${where}`}
                      checked={!isMuted(config.settings.muted, place, topic)}
                      onChange={(_event, { checked }) => {
                        void act('save-notification', { place, topic, isOn: checked })
                      }}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Without a switch, forge sends nothing there. Desktop shows only while this page is in the background.</p>
      {permission === 'default' && (
        <div><Tool icon={<AlertOnRegular />} label="Let this browser show desktop notifications" text="Allow desktop" isMain onPress={allow} /></div>
      )}
      {permission === 'denied' && <p className="muted">Your browser blocks desktop notifications for this page. Allow them in its site settings.</p>}
    </div>
  )
}
