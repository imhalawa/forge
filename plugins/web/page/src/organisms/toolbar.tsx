import { ChevronDownRegular, SearchRegular } from '@fluentui/react-icons'

import { withCommandKey } from '../domain/keys'

type Props = { title: string; onSwitch: () => void }

const SWITCH_KEYS = withCommandKey('K')

export const Toolbar = ({ title, onSwitch }: Props) => (
  <header className="toolbar">
    <span className="brand">Forge</span>
    <button type="button" className="button find" aria-label={`Find, switch or start work. Now: ${title}`}
      onClick={onSwitch}>
      <SearchRegular fontSize={16} aria-hidden="true" />
      <span className="cut">{title}</span>
      <ChevronDownRegular fontSize={16} aria-hidden="true" />
      <kbd className="muted wide-only">{SWITCH_KEYS}</kbd>
    </button>
  </header>
)
