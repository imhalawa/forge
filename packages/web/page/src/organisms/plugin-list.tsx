import { AddRegular, SettingsRegular } from '@fluentui/react-icons'

import { pluginIcon } from '../atoms/node-icon'
import { PLUGIN_STATES } from '../atoms/plugin-state'
import { Tool } from '../atoms/tool'
import type { PluginOverview } from '../domain/plugin'
import { FORGE_ID, pluginHash, shownState } from '../domain/plugin-list'

type Props = { plugins: PluginOverview[]; selected?: string; isAdding: boolean; onAdd: () => void }

const Row = ({ plugin, isCurrent }: { plugin: PluginOverview; isCurrent: boolean }) => {
  const Icon = pluginIcon(plugin.manifest?.icon)
  const state = PLUGIN_STATES[shownState(plugin)]
  const runsIn = plugin.manifest?.runsIn
  return (
    <li className="tree-row" aria-current={isCurrent}>
      <button type="button" className="tree-name" onClick={() => { location.hash = pluginHash(plugin.id) }}>
        <Icon className="muted" fontSize={16} aria-hidden="true" />
        <span className="wrap">{plugin.name}</span>
      </button>
      <span className={`count state plugin-state ${state.tone}`} title={runsIn && `${state.words} ${runsIn}`}>
        <state.Icon fontSize={16} aria-hidden="true" />
        {runsIn && <span className="sr-only">{state.words}</span>}
        {runsIn ?? state.words}
      </span>
    </li>
  )
}

const ForgeRow = ({ isCurrent }: { isCurrent: boolean }) => (
  <li className="tree-row" aria-current={isCurrent}>
    <button type="button" className="tree-name" onClick={() => { location.hash = pluginHash(FORGE_ID) }}>
      <SettingsRegular className="muted" fontSize={16} aria-hidden="true" />
      <span className="wrap">Forge</span>
    </button>
  </li>
)

export const PluginList = ({ plugins, selected, isAdding, onAdd }: Props) => (
  <>
    <header className="panel-head">
      <h2>Plugins</h2>
      <Tool icon={<AddRegular />} label={isAdding ? 'Adding' : 'Add a plugin from a zip'} isDisabled={isAdding}
        onPress={onAdd} />
    </header>
    <ul>
      {plugins.map(plugin => <Row key={plugin.id} plugin={plugin} isCurrent={plugin.id === selected} />)}
      <ForgeRow isCurrent={selected === FORGE_ID} />
    </ul>
  </>
)
