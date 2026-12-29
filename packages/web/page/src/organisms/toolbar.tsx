import type { Iconed, Run } from '@imhalawa/forge-sdk/contributes'
import { ArrowLeftRegular, ArrowRightRegular, SearchRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import type { Added } from '../domain/contributions'
import { withCommandKey } from '../domain/keys'
import { LayoutToggles, type Panels } from '../molecules/layout-toggles'
import { RunButtons } from '../molecules/run-buttons'

type Props = {
  panels: Panels
  onSwitch: () => void
  actions: Added<Iconed>[]
  onRun: (run: Run) => void
}

const SEARCH_HINT = `Find, switch or start work (${withCommandKey('K')})`

export const Toolbar = ({ panels, onSwitch, actions, onRun }: Props) => (
  <header className="toolbar">
    <span className="brand">Forge</span>
    <div className="command">
      <IconButton icon={<ArrowLeftRegular fontSize={16} />} label="Go back" onPress={() => history.back()} />
      <IconButton icon={<ArrowRightRegular fontSize={16} />} label="Go forward" onPress={() => history.forward()} />
      <button type="button" className="button find" aria-label={SEARCH_HINT} title={SEARCH_HINT} onClick={onSwitch}>
        <SearchRegular fontSize={16} aria-hidden="true" />Search
      </button>
    </div>
    <div className="toolbar-end">
      <RunButtons actions={actions} onRun={onRun} isIconOnly />
      <LayoutToggles panels={panels} />
    </div>
  </header>
)
