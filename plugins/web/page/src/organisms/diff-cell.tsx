import type { DiffLine } from '../../../../../src/kit/shared/diff-lines'
import { piecesOf } from '../library/highlight'
import type { useDrag } from '../library/use-picking'
import type { Side } from '../library/types'

type Props = {
  line?: DiffLine
  side: Side
  isUnified: boolean
  tokens?: { text: string; className?: string }[]
  path: string
  row: number
  isMarked: boolean
  drag: ReturnType<typeof useDrag>
  onPick: (rows: { path: string; from: number; to: number; side: Side }) => void
  onSelecting: () => void
}

const SIGNS = { add: '+', del: '-', ctx: ' ' } as const

export const DiffCell = (props: Props) => {
  const { line, side, isUnified, tokens, path, row, isMarked, drag, onPick, onSelecting } = props
  if (!line) return <div className="line blank" />

  const number = side === 'old' ? line.oldLine : line.newLine
  const pieces = piecesOf(line, tokens)
  const here = { path, from: row, to: row, side }
  return (
    <div className={`line ${line.kind} ${isMarked ? 'marked' : ''}`}>
      <button
        type="button"
        className="numbers"
        aria-label={`Comment on ${side === 'old' ? 'removed ' : ''}line ${number}`}
        data-numbers={isUnified ? undefined : number}
        data-old={isUnified ? line.oldLine ?? '' : undefined}
        data-new={isUnified ? line.newLine ?? '' : undefined}
        onPointerDown={event => {
          if (event.button !== 0) return
          event.preventDefault()
          drag.start(here)
        }}
        onPointerEnter={() => drag.extend(row)}
        onClick={event => {
          if (event.detail === 0) onPick(here)
        }}
      />
      <span className="sign" aria-hidden="true">{SIGNS[line.kind]}</span>
      <code data-row={row} data-side={side} onPointerDown={onSelecting}>
        {pieces.map((piece, index) => (
          <span key={index} className={`${piece.className ?? ''} ${piece.isChanged ? 'changed' : ''}`}>
            {piece.text}
          </span>
        ))}
      </code>
    </div>
  )
}
