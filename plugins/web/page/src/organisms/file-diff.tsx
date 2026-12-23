import { AddSquareRegular, ArrowDownRegular, ArrowUpRegular, CheckmarkSquareFilled } from '@fluentui/react-icons'
import { OpenRegular } from '@fluentui/react-icons'
import { Fragment, type ReactNode, useMemo, useRef } from 'react'

import type { DiffView } from '@imhalawa/veneer/components/diff/types'
import { type DiffLine, diffLines, diffRows, lineAt } from '@imhalawa/veneer/shared/diff-lines'
import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import { Tool } from '../atoms/tool'
import { highlight } from '../domain/highlighted-code'
import type { Rows } from '../domain/picked-text'
import { useDrag } from '../hooks/use-picking'
import type { ReviewComment, ReviewFile, Side } from '../domain/review'
import { Comment, CommentBox } from './diff-comments'
import type { Writing } from '../domain/review'
import { DiffCell } from './diff-cell'

export type FileActions = {
  write: (writing?: Writing) => void
  type: (text: string) => void
  pick: (rows: Rows) => void
  save: (writing: Writing, text: string) => void
  remove: (comment: ReviewComment) => void
  stage: (file: ReviewFile) => void
  step: (by: number) => void
  open: (file: ReviewFile) => void
}

type Props = {
  file: ReviewFile
  patch?: string
  isBinary?: boolean
  comments: ReviewComment[]
  writing?: Writing
  view: DiffView
  at: number
  amount: number
  isBusy: boolean
  actions: FileActions
}

const linesOf = (rows: ReturnType<typeof diffRows>): (DiffLine | { hunk: string })[] =>
  rows.flatMap((row): (DiffLine | { hunk: string })[] => {
    if (row.hunk !== undefined) return [{ hunk: row.hunk }]
    return [...new Set([row.left, row.right])].filter(line => line !== undefined)
  })

export const FileDiff = (props: Props) => {
  const { file, patch = '', isBinary, comments, writing, view, at, amount, isBusy, actions } = props
  const rows = useMemo(() => diffRows(diffLines(patch), view), [patch, view])
  const tokens = useMemo(() => highlight(file.path, linesOf(rows)), [file.path, rows])
  const isUnified = view === 'unified'
  const section = useRef<HTMLElement>(null)
  const drag = useDrag(actions.pick)
  const { picking } = drag

  const isMarked = (row: number, side: Side) => {
    if (picking) {
      const isInside = row >= Math.min(picking.from, picking.to) && row <= Math.max(picking.from, picking.to)
      return isInside && (isUnified || side === picking.side)
    }
    const line = writing?.side === side ? lineAt(rows[row], side) : undefined
    return line !== undefined && line >= writing!.line && line <= (writing!.endLine ?? writing!.line)
  }

  const below = new Map<number, ReactNode[]>()
  const place = (key: string, side: Side | undefined, line: number | undefined, node: ReactNode) => {
    const row = side && line !== undefined ? rows.findIndex(candidate => lineAt(candidate, side) === line) : -1
    below.set(row, [...(below.get(row) ?? []), <Fragment key={key}>{node}</Fragment>])
  }
  for (const comment of comments.filter(candidate => candidate.id !== writing?.id)) {
    const edit = () => actions.write({ ...comment, line: comment.line!, side: comment.side!, id: comment.id })
    const card = <Comment comment={comment} onEdit={edit} onDelete={() => actions.remove(comment)} />
    place(comment.id, comment.side, comment.endLine ?? comment.line, card)
  }
  if (writing) {
    const box = (
      <CommentBox writing={writing} onType={actions.type} onSave={text => actions.save(writing, text)}
        onCancel={() => actions.write()} />
    )
    place('writing', writing.side, writing.endLine ?? writing.line, box)
  }

  const cell = (line: DiffLine | undefined, row: number, side: Side) => (
    <DiffCell
      line={line}
      side={side}
      isUnified={isUnified}
      tokens={line && tokens.get(line)}
      path={file.path}
      row={row}
      isMarked={isMarked(row, side)}
      drag={drag}
      onPick={actions.pick}
      onSelecting={() => {
        if (!isUnified && section.current) section.current.dataset.selecting = side
      }}
    />
  )

  return (
    <section ref={section} className="file" data-file={file.path}>
      <header>
        <h2><PathName text={file.path} /></h2>
        <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
        <span className="muted">{file.state}</span>
        <span className="push" />
        <Tool icon={<ArrowUpRegular />} label="Previous file" keys="p" isDisabled={at === 0}
          onPress={() => actions.step(-1)} />
        <span className="muted">{at + 1} of {amount}</span>
        <Tool icon={<ArrowDownRegular />} label="Next file" keys="n" isDisabled={at === amount - 1}
          onPress={() => actions.step(1)} />
        <Tool icon={<OpenRegular />} label="Open in the editor" onPress={() => actions.open(file)} />
        <Tool
          icon={file.isStaged ? <CheckmarkSquareFilled className="staged" /> : <AddSquareRegular />}
          text={file.isStaged ? 'Staged' : 'Stage'}
          keys="s"
          label={file.isStaged ? 'Unstage this file' : 'Stage this file'}
          isPressed={file.isStaged === true}
          isDisabled={isBusy}
          onPress={() => actions.stage(file)}
        />
      </header>
      <div className="lines">
        {below.get(-1)}
        {isBinary && <p className="note">A binary file has no lines to show.</p>}
        {!isBinary && rows.length === 0 && <p className="note">There are no changed lines to show.</p>}
        {rows.map((row, index) => (
          <Fragment key={index}>
            {row.hunk !== undefined && <div className="hunk">{row.hunk}</div>}
            {row.hunk === undefined && !isUnified && (
              <div className="pair">{cell(row.left, index, 'old')}{cell(row.right, index, 'new')}</div>
            )}
            {row.hunk === undefined && isUnified && cell(row.right ?? row.left, index, row.right ? 'new' : 'old')}
            {below.get(index)}
          </Fragment>
        ))}
      </div>
    </section>
  )
}
