import type { Shell } from '@imhalawa/forge-web/ui'
import { createPortal } from 'react-dom'

import { useDiffEditor } from '../hooks/use-diff-editor'
import { type Picked, useEditorInput } from '../hooks/use-editor-input'
import { useViewZones, type Zone } from '../hooks/use-view-zones'
import type { Sides } from '../domain/diff-sides'
import type { LineRange } from '../domain/review'

type Props = {
  path: string
  only?: string
  sides: Sides
  isSplit: boolean
  isWhole: boolean
  zones: Zone[]
  waitingHeight: number
  onComment: (range: LineRange) => void
  onPick: (picked?: Picked) => void
  theme: ReturnType<Shell['useTheme']>
  isSpaceHidden: boolean
}

export const CodeDiff = (props: Props) => {
  const { path, only, sides, isSplit, isWhole, zones, waitingHeight, onComment, onPick, theme } = props
  const { isSpaceHidden } = props
  const { host, editor, computed } = useDiffEditor({ path, sides, isSplit, isWhole, theme, isSpaceHidden })
  useEditorInput(editor, { onComment, onPick })
  const placed = useViewZones(editor, zones, isSplit, computed)

  return (
    <>
      <div className="code-clip" data-only={only} data-laid-out={computed > 0}
        style={computed > 0 ? undefined : { minHeight: waitingHeight }}>
        <div ref={host} className="code-diff" />
      </div>
      {placed.map(zone => createPortal(zone.node, zone.target, zone.key))}
    </>
  )
}
