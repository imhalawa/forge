import {
  CheckboxCheckedFilled, CheckboxUncheckedRegular, ChevronDownRegular, ChevronRightRegular, CommentAddRegular,
  OpenRegular, TextCollapseRegular, TextExpandRegular,
} from '@fluentui/react-icons'
import { Fragment, type ReactNode, useMemo, useRef } from 'react'

import type { DiffView } from '@imhalawa/veneer/components/diff/types'
import { type DiffLine, diffLines, diffRows, lineAt } from '@imhalawa/veneer/shared/diff-lines'
import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import { Tool } from '../atoms/tool'
import { highlight } from '../domain/highlighted-code'
import type { Rows } from '../domain/picked-text'
import { useDrag } from '../hooks/use-picking'
import type { FileActions, ReviewComment, ReviewFile, Side } from '../domain/review'
import { Comment, CommentBox } from './diff-comments'
import type { Writing } from '../domain/review'
import { DiffCell } from './diff-cell'

type Props = {
  file: ReviewFile
  patch?: string
  isBinary?: boolean
  comments: ReviewComment[]
  writing?: Writing
  view: DiffView
  isOpen: boolean
  isWhole: boolean
  onFlip: () => void
  onWhole: () => void
  isBusy: boolean
  actions: FileActions
}

const linesOf = (rows: ReturnType<typeof diffRows>): (DiffLine | { hunk: string })[] =>
  rows.flatMap((row): (DiffLine | { hunk: string })[] => {
    if (row.hunk !== undefined) return [{ hunk: row.hunk }]
    return [...new Set([row.left, row.right])].filter(line => line !== undefined)
  })

const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/u

const hunkWords = (hunk: string): string => {
  const [, line, around] = HUNK.exec(hunk) ?? []
  return line ? `Line ${line}${around ? `   ${around}` : ''}` : hunk
}

export const FileDiff = (props: Props) => {
  const { file, patch = '', isBinary, comments, writing, view, isBusy, actions } = props
  const { isOpen, isWhole, onFlip, onWhole } = props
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
    if (line === undefined || writing?.line === undefined) return false
    return line >= writing.line && line <= (writing.endLine ?? writing.line)
  }

  const below = new Map<number, ReactNode[]>()
  const place = (key: string, side: Side | undefined, line: number | undefined, node: ReactNode) => {
    const row = side && line !== undefined ? rows.findIndex(candidate => lineAt(candidate, side) === line) : -1
    below.set(row, [...(below.get(row) ?? []), <Fragment key={key}>{node}</Fragment>])
  }
  for (const comment of comments.filter(candidate => candidate.id !== writing?.id)) {
    const edit = () => actions.write({ ...comment, side: comment.side ?? 'new' })
    const card = <Comment comment={comment} onEdit={edit} onDelete={() => actions.remove(comment)}
      onKeep={() => actions.keep(comment)} />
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
    <section ref={section} className="file" data-file={file.path} data-open={isOpen}>
      <header>
        <Tool icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
          label={isOpen ? 'Fold this file' : 'Open this file'} onPress={onFlip} />
        <h2><PathName text={file.path} /></h2>
        <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
        {file.state !== 'changed' && <span className="muted file-state">{file.state}</span>}
        <span className="push" />
        {file.state === 'changed' && (
          <Tool icon={isWhole ? <TextCollapseRegular /> : <TextExpandRegular />} isPressed={isWhole}
            label={isWhole ? 'Show only the changes' : 'Show the whole file'} onPress={onWhole} />
        )}
        <Tool icon={<CommentAddRegular />} label="Comment on the whole file"
          onPress={() => actions.write({ path: file.path, side: 'new', text: '' })} />
        <Tool icon={<OpenRegular />} label="Open in the editor" onPress={() => actions.open(file)} />
        <Tool
          icon={file.isStaged ? <CheckboxCheckedFilled className="staged" /> : <CheckboxUncheckedRegular />}
          keys="s"
          label={file.isStaged ? 'Unstage this file' : 'Stage this file'}
          isPressed={file.isStaged === true}
          isDisabled={isBusy}
          onPress={() => actions.stage(file)}
        />
      </header>
      {isOpen && (
        <div className="lines">
          {below.get(-1)}
          {isBinary && <p className="note">A binary file has no lines to show.</p>}
          {!isBinary && rows.length === 0 && <p className="note">There are no changed lines to show.</p>}
          {rows.map((row, index) => (
            <Fragment key={index}>
              {row.hunk !== undefined && (
                <button type="button" className="hunk" disabled={isWhole || file.state !== 'changed'} onClick={onWhole}
                  title="Show the whole file">
                  {hunkWords(row.hunk)}
                </button>
              )}
              {row.hunk === undefined && !isUnified && (
                <div className="pair">{cell(row.left, index, 'old')}{cell(row.right, index, 'new')}</div>
              )}
              {row.hunk === undefined && isUnified && cell(row.right ?? row.left, index, row.right ? 'new' : 'old')}
              {below.get(index)}
            </Fragment>
          ))}
        </div>
      )}
    </section>
  )
}
