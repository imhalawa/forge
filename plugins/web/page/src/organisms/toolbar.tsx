import { ArrowLeftRegular, ArrowRightRegular, SearchRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import { withCommandKey } from '../domain/keys'
import { LayoutToggles, type Panels } from '../molecules/layout-toggles'

type Props = { panels: Panels; onSwitch: () => void }

const SEARCH_HINT = `Find, switch or start work (${withCommandKey('K')})`

export const Toolbar = ({ panels, onSwitch }: Props) => (
  <header className="toolbar">
    <span className="brand">Forge</span>
    <div className="command">
      <IconButton icon={<ArrowLeftRegular fontSize={16} />} label="Go back" onPress={() => history.back()} />
      <IconButton icon={<ArrowRightRegular fontSize={16} />} label="Go forward" onPress={() => history.forward()} />
      <button type="button" className="button find" aria-label={SEARCH_HINT} title={SEARCH_HINT} onClick={onSwitch}>
        <SearchRegular fontSize={16} aria-hidden="true" />Search
      </button>
    </div>
    <LayoutToggles panels={panels} />
  </header>
)
