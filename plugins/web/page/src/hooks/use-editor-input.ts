import { useEffect, useRef } from 'react'

import type { LineRange, Side } from '../domain/review'
import { monaco } from './editor-setup'
import type { DiffEditor } from './use-diff-editor'

const { MouseTargetType } = monaco.editor

export type Picked = LineRange & { selected: string; x: number; y: number }
type Given = { onComment: (range: LineRange) => void; onPick: (picked?: Picked) => void }

const rangeOf = (model: monaco.editor.ITextModel, side: Side, from: number, to: number): LineRange => {
  const [start, end] = [Math.min(from, to), Math.max(from, to)]
  const lines = Array.from({ length: end - start + 1 }, (_, at) => model.getLineContent(start + at))
  return { side, line: start, endLine: end, code: lines.join('\n') }
}

const removedAt = (editor: DiffEditor, after: number) =>
  editor.getLineChanges()?.find(change => {
    const above = change.modifiedEndLineNumber === 0 ? 0 : 1
    return change.originalEndLineNumber > 0 && change.modifiedStartLineNumber - above === after
  })

const pickedIn = (one: monaco.editor.ICodeEditor, side: Side): Picked | undefined => {
  const selection = one.getSelection()
  const model = one.getModel()
  if (!selection || !model) return undefined
  const isToLineStart = selection.endColumn === 1 && selection.endLineNumber > selection.startLineNumber
  const end = selection.endLineNumber - (isToLineStart ? 1 : 0)
  const at = one.getScrolledVisiblePosition(selection.getEndPosition())
  const box = one.getDomNode()?.getBoundingClientRect()
  const range = rangeOf(model, side, selection.startLineNumber, end)
  const selected = model.getValueInRange(selection).trim()
  return { ...range, selected, x: (box?.left ?? 0) + (at?.left ?? 0), y: (box?.top ?? 0) + (at?.top ?? 0) + 24 }
}

export const useEditorInput = (editor: DiffEditor | undefined, given: Given) => {
  const latest = useRef(given)
  latest.current = given

  useEffect(() => {
    if (!editor) return
    const sides = [['old', editor.getOriginalEditor()], ['new', editor.getModifiedEditor()]] as const
    const listeners = sides.flatMap(([side, one]) => {
      let from: number | undefined
      const pick = () => latest.current.onPick(pickedIn(one, side))
      return [
        one.onMouseDown(({ target }) => {
          if (target.type === MouseTargetType.GUTTER_LINE_NUMBERS) from = target.position?.lineNumber
          if (target.type !== MouseTargetType.GUTTER_VIEW_ZONE || side === 'old') return
          const removed = removedAt(editor, target.detail.afterLineNumber)
          const model = editor.getModel()?.original
          if (!removed || !model) return
          const { originalStartLineNumber: start, originalEndLineNumber: end } = removed
          latest.current.onComment(rangeOf(model, 'old', start, end))
        }),
        one.onMouseUp(({ target }) => {
          const model = one.getModel()
          if (from === undefined || !model) return pick()
          latest.current.onComment(rangeOf(model, side, from, target.position?.lineNumber ?? from))
          from = undefined
        }),
        one.onKeyUp(pick),
      ]
    })
    return () => listeners.forEach(listener => listener.dispose())
  }, [editor])
}
