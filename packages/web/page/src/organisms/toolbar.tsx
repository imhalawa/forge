import { Button } from '@fluentui/react-components'
import type { ComponentProps } from 'react'
import type { Iconed, Run } from '@imhalawa/forge-sdk/contributes'
import { ArrowLeftRegular, ArrowRightRegular, SearchRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import type { Added } from '../domain/contributions'
import { withCommandKey } from '../domain/keys'
import { LayoutToggles, type Panels } from '../molecules/layout-toggles'
import { RunButtons } from '../molecules/run-buttons'
import { ThemePicker } from '../molecules/theme-picker'

type Props = {
  panels: Panels
  onSwitch: () => void
  actions: Added<Iconed>[]
  onRun: (run: Run) => void
  themes: ComponentProps<typeof ThemePicker>
}

const SEARCH_HINT = `Search tasks and agents, or start something new (${withCommandKey('K')})`

export const Toolbar = ({ panels, onSwitch, actions, onRun, themes }: Props) => (
  <header className="toolbar">
    <span className="brand">Forge</span>
    <div className="command">
      <IconButton icon={<ArrowLeftRegular fontSize={16} />} label="Go back" onPress={() => history.back()} />
      <IconButton icon={<ArrowRightRegular fontSize={16} />} label="Go forward" onPress={() => history.forward()} />
      <Button size="small" className="press find" icon={<SearchRegular />} aria-label={SEARCH_HINT} title={SEARCH_HINT}
        onClick={onSwitch}>
        Search
      </Button>
    </div>
    <div className="toolbar-end">
      <RunButtons actions={actions} onRun={onRun} isIconOnly />
      <ThemePicker {...themes} />
      <LayoutToggles panels={panels} />
    </div>
  </header>
)
