import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, Badge, Switch } from '@fluentui/react-components'
import { DeleteRegular, WarningRegular } from '@fluentui/react-icons'

import { pluginIcon } from '../atoms/node-icon'
import { PLUGIN_STATES } from '../atoms/plugin-state'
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
  const { Icon, words, tone } = PLUGIN_STATES[plugin.state]
  const unanswered = plugin.isOn ? unansweredAsks(plugin, plugins) : []
  const { manifest, settings } = plugin
  const PluginIcon = pluginIcon(manifest?.icon)
  const connections = [
    { label: 'Provides', names: manifest?.offers ?? [] },
    { label: 'Calls', names: manifest?.asks ?? [] },
    { label: 'Emits events', names: manifest?.sends ?? [] },
    { label: 'Listens for events', names: manifest?.listensTo ?? [] },
    { label: 'Agent tools', names: manifest?.agentTools ?? [] },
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
          <Switch checked={plugin.isOn} label={plugin.isOn ? 'Enabled' : 'Disabled'}
            aria-label={`Enable ${plugin.name}`}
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
          <Badge appearance="ghost" className="count">
            <WarningRegular fontSize={16} aria-hidden="true" />Missing dependencies
          </Badge>
          {unanswered.map(name => <code key={name}>{name}</code>)}
        </div>
      )}
      <Accordion multiple collapsible defaultOpenItems={['settings']}>
        {connections.length > 0 && (
          <AccordionItem value="connections">
            <AccordionHeader size="small">Queries, commands and events</AccordionHeader>
            <AccordionPanel collapseMotion={null}>
              <div className="facts">
                {connections.map(({ label, names }) => (
                  <div key={label} className="names">
                    <span className="muted">{label}</span>
                    {names.map(name => <code key={name}>{name}</code>)}
                  </div>
                ))}
              </div>
            </AccordionPanel>
          </AccordionItem>
        )}
        {settings !== undefined && (
          <AccordionItem value="settings">
            <AccordionHeader size="small">Settings</AccordionHeader>
            <AccordionPanel collapseMotion={null}><SettingsForm plugin={plugin.id} /></AccordionPanel>
          </AccordionItem>
        )}
      </Accordion>
    </article>
  )
}
