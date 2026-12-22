import { Badge } from '@fluentui/react-components'
import { AddSquareRegular, ArrowDownRegular, ArrowSyncCircleRegular, ArrowUpRegular, CheckmarkSquareFilled } from '@fluentui/react-icons'
import { Fragment, memo, type ReactNode, useMemo, useRef, useState } from 'react'

import type { WebComment, WebFile } from '../../../types'
import type { DiffSide, DiffView } from '../../../src/kit/components/diff/types'
import { type DiffLine, diffText, lineAt } from '../../../src/kit/shared/diff-lines'
import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import { Comment, CommentBox, SentComment, type Writing } from '../molecules/comments'
import { highlight, piecesOf } from '../library/highlight'
import { splitPath } from '../library/file-order'
import { type Rows, rowsOf } from '../library/selection'
import { Tool } from '../atoms/tool'

export type FileActions = {
  onPick: (rows: Rows) => void; onType: (text: string) => void; onSave: (writing: Writing, text: string, isLast: boolean) => void; onHide: (comment: WebComment) => void; onCancel: () => void
  onEdit: (comment: WebComment) => void; onDiscard: (comment: WebComment) => void; onStage: (file: WebFile) => void; onStep: (by: number) => void
}
type Props = { file: WebFile; sent: WebComment[]; isChanged: boolean; view: DiffView; writing?: Writing; at: number; amount: number; isBusy: boolean; actions: FileActions }

const STATUS = { added: 'New', modified: '', deleted: 'Deleted', renamed: 'Renamed' } as const
const NO_LINE = -1
const SIGN = { add: '+', del: '-', ctx: ' ' } as const

export const FileDiff = memo(({ file, sent, isChanged, view, writing, at, amount, isBusy, actions }: Props) => {
  const rows = rowsOf(file.diff, view)
  const tokens = useMemo(() => highlight(file.path, rows.flatMap((row): (DiffLine | { hunk: string })[] => (row.hunk !== undefined ? [{ hunk: row.hunk }] : [...new Set([row.left, row.right])].filter(line => line !== undefined)))), [file.path, rows])
  const [picking, setPicking] = useState<Rows>()
  const drag = useRef<Rows>(undefined)
  const section = useRef<HTMLElement>(null)

  const below = new Map<number, ReactNode[]>()
  const place = (key: string, side: DiffSide, line: number, node: ReactNode) => {
    const row = rows.findIndex(candidate => lineAt(candidate, side) === line)
    below.set(row, [...(below.get(row) ?? []), <Fragment key={key}>{node}</Fragment>])
  }
  for (const comment of sent) {
    const isInPlace = diffText(file.diff, comment.side, comment.start, comment.end) === comment.code
    place(comment.id, comment.side, isInPlace ? comment.end : NO_LINE, <SentComment comment={comment} onHide={() => actions.onHide(comment)} />)
  }
  for (const comment of file.comments) {
    if (comment.id !== writing?.id) place(comment.id, comment.side, comment.end, <Comment comment={comment} onEdit={() => actions.onEdit(comment)} onDiscard={() => actions.onDiscard(comment)} />)
  }
  if (writing) place('writing', writing.side, writing.end, <CommentBox writing={writing} onType={actions.onType} onSave={(text, isLast) => actions.onSave(writing, text, isLast)} onCancel={actions.onCancel} />)

  const isMarked = (row: number, side: DiffSide) => {
    if (picking) return row >= Math.min(picking.from, picking.to) && row <= Math.max(picking.from, picking.to) && (view === 'unified' || side === picking.side)
    const line = writing && side === writing.side ? lineAt(rows[row], side) : undefined
    return line !== undefined && line >= writing!.start && line <= writing!.end
  }
  const pick = (next: Rows | undefined) => { drag.current = next; setPicking(next) }
  const finish = () => {
    removeEventListener('pointerup', finish)
    const rowsPicked = drag.current
    pick(undefined)
    if (rowsPicked) actions.onPick(rowsPicked)
  }
  const startDrag = (row: number, side: DiffSide) => {
    pick({ path: file.path, from: row, to: row, side })
    addEventListener('pointerup', finish)
  }

  const cell = (line: DiffLine | undefined, row: number, side: DiffSide) => {
    if (!line) return <div key={side} className="line blank" />
    const number = side === 'old' ? line.oldLine : line.newLine
    return (
      <div key={side} className={`line ${line.kind} ${isMarked(row, side) ? 'marked' : ''}`}>
        <button
          type="button" className="numbers" aria-label={`Comment on ${side === 'old' ? 'removed ' : ''}line ${number}`}
          data-numbers={view === 'unified' ? undefined : number} data-old={view === 'unified' ? line.oldLine ?? '' : undefined} data-new={view === 'unified' ? line.newLine ?? '' : undefined}
          onPointerDown={event => { if (event.button === 0) { event.preventDefault(); startDrag(row, side) } }}
          onPointerEnter={() => { if (drag.current) pick({ ...drag.current, to: row }) }}
          onClick={event => { if (event.detail === 0) actions.onPick({ path: file.path, from: row, to: row, side }) }}
        />
        <span className="sign" data-sign={SIGN[line.kind]} aria-hidden="true" />
        <code
          data-row={row} data-side={side}
          onPointerDown={() => { if (view === 'split' && section.current) section.current.dataset.selecting = side }}
        >{piecesOf(line, tokens.get(line)).map((piece, index) => <span key={index} className={`${piece.className ?? ''} ${piece.isChanged ? 'changed' : ''}`.trim() || undefined}>{piece.text}</span>)}{'\n'}</code>
      </div>
    )
  }

  const { folder, name } = splitPath(file.path)
  const isStaged = file.staged === 'all'
  return (
    <section ref={section} className="file" id={`file:${file.path}`} data-file={file.path}>
      <header>
        <h2><span className="muted"><PathName text={folder} /></span><PathName text={name} /></h2>
        <Counts {...file} />
        {STATUS[file.status] && <Badge size="medium" appearance="tint" color="informative">{STATUS[file.status]}</Badge>}
        {file.staged === 'part' && <Badge size="medium" appearance="tint" color="warning">Partly staged</Badge>}
        {isChanged && <Badge size="medium" appearance="tint" color="warning" icon={<ArrowSyncCircleRegular />}>Changed since you looked</Badge>}
        <span className="push" />
        <Tool icon={<ArrowUpRegular />} label="Previous file" keys="p" isDisabled={at === 0} onPress={() => actions.onStep(-1)} />
        <span className="muted">{at + 1} of {amount}</span>
        <Tool icon={<ArrowDownRegular />} label="Next file" keys="n" isDisabled={at === amount - 1} onPress={() => actions.onStep(1)} />
        <Tool icon={isStaged ? <CheckmarkSquareFilled className="staged" /> : <AddSquareRegular />} text={isStaged ? 'Staged' : 'Stage'} keys="s" label={isStaged ? `Unstage ${name}` : `Stage ${name} and go to the next file`} isPressed={isStaged} isDisabled={isBusy} onPress={() => actions.onStage(file)} />
      </header>
      <div className={`lines ${view}`}>
        {below.get(-1)}
        {file.note && <p className="note">{file.note}</p>}
        {rows.map((row, index) => (
          <Fragment key={index}>
            {row.hunk !== undefined ? <div className="hunk" data-hunk={row.hunk} />
              : view === 'split' ? <div className="pair">{cell(row.left, index, 'old')}{cell(row.right, index, 'new')}</div>
                : cell(row.right ?? row.left, index, row.right ? 'new' : 'old')}
            {below.get(index)}
          </Fragment>
        ))}
      </div>
    </section>
  )
})
