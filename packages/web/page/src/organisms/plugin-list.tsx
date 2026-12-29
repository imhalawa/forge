import { Tab, TabList } from '@fluentui/react-components'
import { AddRegular, SettingsRegular } from '@fluentui/react-icons'

import { pluginIcon } from '../atoms/node-icon'
import { PLUGIN_STATES } from '../atoms/plugin-state'
import { Tool } from '../atoms/tool'
import type { PluginOverview } from '../domain/plugin'
import { FORGE_ID, pluginHash, shownState } from '../domain/plugin-list'

type Props = { plugins: PluginOverview[]; selected?: string; isAdding: boolean; onAdd: () => void }

const Row = ({ plugin }: { plugin: PluginOverview }) => {
  const Icon = pluginIcon(plugin.manifest?.icon)
  const state = PLUGIN_STATES[shownState(plugin)]
  const runsIn = plugin.manifest?.runsIn
  return (
    <Tab value={plugin.id} icon={<Icon />}>
      <span className="listed">
        <span className="wrap">{plugin.name}</span>
        <span className={`count state plugin-state ${state.tone}`} title={runsIn && `${state.words} ${runsIn}`}>
          <state.Icon fontSize={16} aria-hidden="true" />
          {runsIn && <span className="sr-only">{state.words}</span>}
          {runsIn ?? state.words}
        </span>
      </span>
    </Tab>
  )
}

export const PluginList = ({ plugins, selected, isAdding, onAdd }: Props) => (
  <>
    <header className="panel-head">
      <h2>Plugins</h2>
      <Tool icon={<AddRegular />} label={isAdding ? 'Adding' : 'Add a plugin from a zip'} isDisabled={isAdding}
        onPress={onAdd} />
    </header>
    <TabList vertical size="small" selectedValue={selected ?? ''}
      onTabSelect={(_event, { value }) => { location.hash = pluginHash(String(value)) }}>
      {plugins.map(plugin => <Row key={plugin.id} plugin={plugin} />)}
      <Tab value={FORGE_ID} icon={<SettingsRegular />}>Forge</Tab>
    </TabList>
  </>
)
