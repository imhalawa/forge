import { Tooltip } from '@fluentui/react-components'
import {
  PanelBottomFilled, PanelBottomRegular, PanelLeftFilled, PanelLeftRegular, PanelRightFilled, PanelRightRegular,
} from '@fluentui/react-icons'

export type Panel = { isShown: boolean; flip: (isShown: boolean) => void; name?: string }

export type Panels = { left?: Panel; bottom: Panel; right: Panel }

const SIDES = [
  { side: 'left', name: 'Tasks', Shown: PanelLeftFilled, Hidden: PanelLeftRegular },
  { side: 'bottom', name: 'Bottom panel', Shown: PanelBottomFilled, Hidden: PanelBottomRegular },
  { side: 'right', name: 'Chat', Shown: PanelRightFilled, Hidden: PanelRightRegular },
] as const

export const LayoutToggles = ({ panels }: { panels: Panels }) => (
  <div className="layout-toggles">
    {SIDES.map(({ side, name, Shown, Hidden }) => {
      const panel = panels[side]
      if (!panel) return null
      const Icon = panel.isShown ? Shown : Hidden
      return (
        <Tooltip key={side} content={panel.name ?? name} relationship="label">
          <button type="button" className="icon-button" aria-pressed={panel.isShown}
            onClick={() => panel.flip(!panel.isShown)}>
            <Icon fontSize={16} aria-hidden="true" />
          </button>
        </Tooltip>
      )
    })}
  </div>
)
