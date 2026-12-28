import { createPortal } from 'react-dom'

import { useDiffEditor } from '../hooks/use-diff-editor'
import { type Picked, useEditorInput } from '../hooks/use-editor-input'
import { useMedia } from '../hooks/use-media'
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
  onComment: (range: LineRange) => void
  onPick: (picked?: Picked) => void
}

export const CodeDiff = ({ path, only, sides, isSplit, isWhole, zones, onComment, onPick }: Props) => {
  const isDark = useMedia('(prefers-color-scheme: dark)')
  const { host, editor, computed } = useDiffEditor({ path, sides, isSplit, isWhole, isDark })
  useEditorInput(editor, { onComment, onPick })
  const placed = useViewZones(editor, zones, isSplit, computed)

  return (
    <>
      <div className="code-clip" data-only={only}>
        <div ref={host} className="code-diff" />
      </div>
      {placed.map(zone => createPortal(zone.node, zone.target, zone.key))}
    </>
  )
}
