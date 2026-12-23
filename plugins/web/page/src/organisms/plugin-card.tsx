import { Switch } from '@fluentui/react-components'
import {
  ArrowSyncRegular, CheckmarkCircleFilled, DeleteRegular, ErrorCircleFilled, StopRegular, WarningRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'

import { Tool } from '../atoms/tool'
import { unansweredAsks } from '../library/plugin-needs'
import type { PluginOverview } from '../library/types'
import { ProblemNotice } from '../molecules/problem-notice'
import { SettingsForm } from './settings-form'

const STATES = {
  running: { Icon: CheckmarkCircleFilled, words: 'Running', tone: 'good' },
  starting: { Icon: ArrowSyncRegular, words: 'Starting', tone: 'active' },
  restarting: { Icon: ArrowSyncRegular, words: 'Restarting', tone: 'attention' },
  stopped: { Icon: StopRegular, words: 'Stopped', tone: 'neutral' },
  failed: { Icon: ErrorCircleFilled, words: 'Failed', tone: 'bad' },
} as const

type Props = {
  plugin: PluginOverview
  plugins: PluginOverview[]
  onSwitch: (isOn: boolean) => void
  onRemove: () => void
}

export const PluginCard = ({ plugin, plugins, onSwitch, onRemove }: Props) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const { Icon, words, tone } = STATES[plugin.state]
  const unanswered = plugin.isOn ? unansweredAsks(plugin, plugins) : []
  const offers = plugin.manifest?.offers ?? []
  const problem = plugin.problem ? { code: 'plugin', message: plugin.problem } : undefined

  return (
    <article className="card plugin">
      <header className="bar">
        <h2>{plugin.name}</h2>
        <span className="muted">{plugin.version}</span>
        <span className={`count state ${tone}`}><Icon fontSize={16} aria-hidden="true" />{words}</span>
        <span className="push" />
        <Switch checked={plugin.isOn} label={plugin.isOn ? 'On' : 'Off'} aria-label={`Use ${plugin.name}`}
          onChange={(_event, data) => onSwitch(data.checked)} />
        <Tool icon={<DeleteRegular />} label={`Remove ${plugin.name}`} onPress={onRemove} />
      </header>
      <ProblemNotice problem={problem} />
      {offers.length > 0 && (
        <div className="names">
          <span>Offers</span>
          {offers.map(contract => <code key={contract}>{contract}</code>)}
        </div>
      )}
      {unanswered.length > 0 && (
        <div className="names attention">
          <span className="count"><WarningRegular fontSize={16} aria-hidden="true" />Asks, but nobody offers</span>
          {unanswered.map(contract => <code key={contract}>{contract}</code>)}
        </div>
      )}
      {plugin.manifest?.settings !== undefined && (
        <details onToggle={event => setIsSettingsOpen(event.currentTarget.open)}>
          <summary>Settings</summary>
          {isSettingsOpen && <SettingsForm plugin={plugin.id} />}
        </details>
      )}
    </article>
  )
}
