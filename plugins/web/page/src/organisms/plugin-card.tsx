import { Switch } from '@fluentui/react-components'
import { DeleteRegular, WarningRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import { PLUGIN_STATES } from '../atoms/plugin-state'
import { Summary } from '../atoms/summary'
import { Tool } from '../atoms/tool'
import { unansweredAsks } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import { PluginFacts } from '../molecules/plugin-facts'
import { ProblemNotice } from '../molecules/problem-notice'
import { SettingsForm } from './settings-form'

type Props = {
  plugin: PluginOverview
  plugins: PluginOverview[]
  onSwitch: (isOn: boolean) => void
  onRemove: () => void
}

export const PluginCard = ({ plugin, plugins, onSwitch, onRemove }: Props) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(true)
  const { Icon, words, tone } = PLUGIN_STATES[plugin.state]
  const unanswered = plugin.isOn ? unansweredAsks(plugin, plugins) : []
  const { manifest, settings } = plugin
  const PluginIcon = pluginIcon(manifest?.icon)
  const connections = [
    { label: 'Offers', names: manifest?.offers ?? [] },
    { label: 'Asks', names: manifest?.asks ?? [] },
    { label: 'Tells', names: manifest?.sends ?? [] },
    { label: 'Listens to', names: manifest?.listensTo ?? [] },
    { label: 'Agents may ask', names: manifest?.agentTools ?? [] },
  ].filter(({ names }) => names.length > 0)
  const problem = plugin.problem ? { code: 'plugin', message: plugin.problem } : undefined

  const isStateTold = plugin.state === 'elsewhere' || (plugin.isOn && plugin.state !== 'running')

  return (
    <article className="island plugin">
      <header className="bar">
        <PluginIcon fontSize={20} aria-hidden="true" />
        <span className="bar plugin-name">
          <h2>{plugin.name}</h2>
          <span className="muted">{plugin.version}</span>
          {isStateTold && (
            <span className={`count state ${tone}`}>
              <Icon fontSize={16} aria-hidden="true" />{words} {manifest?.runsIn}
            </span>
          )}
        </span>
        {!manifest?.runsIn && (
          <Switch checked={plugin.isOn} label={plugin.isOn ? 'On' : 'Off'} aria-label={`Use ${plugin.name}`}
            onChange={(_event, data) => onSwitch(data.checked)} />
        )}
        {!plugin.isBuiltIn && (
          <Tool icon={<DeleteRegular />} label={`Remove ${plugin.name}`} onPress={onRemove} />
        )}
      </header>
      <ProblemNotice problem={problem} />
      {manifest && <PluginFacts manifest={manifest} settings={settings} isBuiltIn={plugin.isBuiltIn} />}
      {unanswered.length > 0 && (
        <div className="names attention">
          <span className="count"><WarningRegular fontSize={16} aria-hidden="true" />Needs, but nobody offers</span>
          {unanswered.map(name => <code key={name}>{name}</code>)}
        </div>
      )}
      {connections.length > 0 && (
        <details>
          <Summary>Connections</Summary>
          <div className="facts">
            {connections.map(({ label, names }) => (
              <div key={label} className="names">
                <span className="muted">{label}</span>
                {names.map(name => <code key={name}>{name}</code>)}
              </div>
            ))}
          </div>
        </details>
      )}
      {settings !== undefined && (
        <details open onToggle={event => setIsSettingsOpen(event.currentTarget.open)}>
          <Summary>Settings</Summary>
          {isSettingsOpen && <SettingsForm plugin={plugin.id} />}
        </details>
      )}
    </article>
  )
}
