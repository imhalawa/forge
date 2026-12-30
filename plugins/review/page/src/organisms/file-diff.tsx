import {
  CheckboxCheckedRegular, CheckboxUncheckedRegular, ChevronDownRegular, ChevronRightRegular, CommentAddRegular,
  ArrowClockwiseRegular, CopyRegular, HistoryRegular, OpenRegular, TextCollapseRegular, TextExpandRegular,
} from '@fluentui/react-icons'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { type Shell, Tool } from '@imhalawa/forge-web/ui'

import { DIFF_QUERY } from '../domain/address'
import { Counts } from '../atoms/counts'
import { FileIcon } from '../atoms/file-icon'
import { FilePath } from '../atoms/file-path'
import { isOnlySpacing, isShownFolded, type Sides, sidesOf } from '../domain/diff-sides'
import { movedTo, rewrittenTo, whereItWas } from '../domain/moved-line'
import { noteOf, placeAbove } from '../domain/review-rules'
import type { Diff, DiffFile, FileActions, LineRange, ReviewComment, ReviewFile, Writing } from '../domain/review'
import { useHeld } from '../hooks/use-held'
import { SPACES_HIDDEN } from '../hooks/use-view-choices'
import type { Picked } from '../hooks/use-editor-input'
import { useNearView } from '../hooks/use-near-view'
import { useSince } from '../hooks/use-since'
import type { Zone } from '../hooks/use-view-zones'
import { CodeDiff } from './code-diff'
import { RevertFile, revertZones } from '../molecules/revert-change'
import { Comment, CommentBox } from './diff-comments'

type Props = {
  shell: Shell
  address: string
  file: ReviewFile
  latest?: DiffFile
  comments: ReviewComment[]
  writing?: Writing
  isSplit: boolean
  isOpen: boolean
  onFlip: () => void
  onPick: (picked?: Picked & { path: string }) => void
  onComment: (range: LineRange & { path: string }) => void
  isBusy: boolean
  actions: FileActions
  onBehind: (path: string, isBehind: boolean) => void
}

const ROW = 24
const SAME_LINES = 'The lines are the same as when you marked this file.'
const ONLY_SPACES = 'Only whitespace changed, and it is hidden.'

const placedOf = ({ comments, writing, actions }: Props, sides?: Sides, isSince?: boolean) => {
  const zones: Zone[] = []
  const above: ReactNode[] = []
  const hidden: boolean[] = []
  const lastLine = sides && { old: sides.original.split('\n').length, new: sides.modified.split('\n').length }
  const place = (key: string, range: { side?: 'old' | 'new'; line?: number; endLine?: number }, node: ReactNode) => {
    const side = range.side ?? 'new'
    const line = range.endLine ?? range.line
    const isNewHere = key === 'writing' && side === 'new' && writing?.id === undefined
    if (placeAbove(lastLine, side, line) || (isSince && !isNewHere)) return above.push(<div key={key}>{node}</div>)
    if (!isSince) hidden.push(!isShownFolded(sides!, side, line!))
    zones.push({ key, side, line: line!, node })
  }
  for (const comment of comments.filter(candidate => candidate.id !== writing?.id)) {
    const edit = () => actions.write({ ...comment, side: comment.side ?? 'new' })
    const isLost = sides !== undefined && comment.isOutdated === true && comment.code !== undefined
    const text = comment.side === 'old' ? sides?.original : sides?.modified
    const moved = isLost ? movedTo(text!, comment) : undefined
    const rewritten = isLost && !moved ? rewrittenTo(text!, comment) : undefined
    const isGone = isLost && !moved && !rewritten
    const shown = { ...comment, ...moved, ...rewritten }
    place(comment.id, isGone ? { ...shown, ...whereItWas(text!, comment) } : shown, (
      <div data-thread={comment.id}>
        <Comment comment={shown} isGone={isGone} isChanged={rewritten !== undefined}
          onEdit={edit} onDelete={() => actions.remove(comment)}
          onKeep={() => actions.keep(comment)} onReply={text => actions.reply(comment, text)}
          onResolve={() => actions.resolve(comment)} />
      </div>
    ))
  }
  if (writing) {
    place('writing', writing, (
      <CommentBox writing={writing} onType={actions.type} onSave={text => actions.save(writing, text)}
        onCancel={() => actions.write()} />
    ))
  }
  return { zones, above, isHiding: hidden.includes(true) }
}

export const FileDiff = (props: Props) => {
  const { shell, address, file, latest, isOpen, isSplit, isBusy, actions } = props
  const { onFlip, onPick, onComment, onBehind } = props
  const { path } = file
  const isBinary = latest?.isBinary
  const [isWholeWanted, setIsWholeWanted] = useState(false)
  const { element, wasNear } = useNearView()
  const input = { path, isWhole: true }
  const asked = wasNear && isOpen && !isBinary ? DIFF_QUERY : undefined
  const theme = shell.useTheme()
  const whole = shell.useAsk<Diff>(asked, address, input)
  const shown = useHeld(whole.value, file.version, whole.reload)
  useEffect(() => onBehind(path, shown.isBehind), [path, shown.isBehind, onBehind])
  const patch = shown.diff?.files[0]?.patch
  const sides = useMemo(() => (patch === undefined ? undefined : sidesOf(patch)), [patch])
  const isDrawn = sides !== undefined && patch !== ''
  const { isOn, since, isSame, toggle } = useSince(shell, address, file, shown, isDrawn ? sides : undefined)
  const isRead = isBinary || shown.diff !== undefined
  const placed = isRead ? placedOf(props, isDrawn ? sides : undefined, since !== undefined) : undefined
  const [isSpaceHidden] = shell.useKept(SPACES_HIDDEN, false)
  const isOnlySpace = isSpaceHidden && isDrawn && isOnlySpacing(since ?? sides)
  const quiet = isOnlySpace ? ONLY_SPACES : noteOf({ isBinary, files: shown.diff?.files })
  const note = isSame ? SAME_LINES : quiet
  const isStale = isBusy || shown.isBehind || latest?.version !== file.version
  const revert: FileActions['revert'] = async (...chosen) => {
    const isReverted = await actions.revert(...chosen)
    if (isReverted) shown.reload()
    return isReverted
  }
  const reverting = { file: latest, isDisabled: isStale, revert }
  const zones = since ? placed?.zones : [...(placed?.zones ?? []), ...revertZones(reverting)]
  const isHidden = (side?: string) => since !== undefined && side === 'old'
  const isWhole = isWholeWanted || placed?.isHiding === true
  const waitingRows = (file.additions ?? 0) + (file.deletions ?? 0) + 6

  return (
    <section ref={element} className="file" data-file={path} data-open={isOpen}>
      <header>
        <Tool icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
          label={isOpen ? 'Fold this file' : 'Open this file'} onPress={onFlip} />
        <FileIcon path={path} />
        <FilePath path={path} />
        <Tool icon={<CopyRegular />} label="Copy the path" onPress={() => void navigator.clipboard.writeText(path)} />
        <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
        {file.state !== 'changed' && <span className="muted file-state">{file.state}</span>}
        <span className="push" />
        {shown.isBehind && (
          <Tool icon={<ArrowClockwiseRegular />} label="This file changed. Show the new lines" isMain
            onPress={shown.reload} />
        )}
        {file.hasSince && (
          <Tool icon={<HistoryRegular />} isPressed={isOn}
            label={isOn ? 'Show the whole change' : 'Show only what changed since your review'}
            onPress={() => {
              toggle()
              if (!isOn && !isOpen) onFlip()
            }} />
        )}
        {(file.state === 'changed' || since) && (
          <Tool icon={isWhole ? <TextCollapseRegular /> : <TextExpandRegular />} isPressed={isWhole}
            label={isWhole ? 'Show only the changes' : 'Show the whole file'}
            onPress={() => setIsWholeWanted(!isWhole)} />
        )}
        <Tool icon={<CommentAddRegular />} label="Comment on the whole file"
          onPress={() => actions.write({ path, side: 'new', text: '' })} />
        <Tool icon={<OpenRegular />} label="Open in the editor" onPress={() => actions.open(file)} />
        {file.version !== undefined && <RevertFile {...reverting} />}
        <Tool
          icon={file.isReviewed ? <CheckboxCheckedRegular className="reviewed" /> : <CheckboxUncheckedRegular />}
          keys="s"
          label={shown.isBehind ? 'Reload this file before marking it'
            : file.isReviewed ? 'Unmark this file as reviewed' : 'Mark as reviewed'}
          isPressed={file.isReviewed === true}
          isDisabled={isBusy || shown.isBehind || file.version === undefined}
          onPress={() => actions.mark(file)}
        />
      </header>
      {isOpen && (
        <div className="lines">
          {placed?.above}
          {note && <p className="note">{note}</p>}
          {!isBinary && !shown.diff && <div style={{ height: waitingRows * ROW }} />}
          {isDrawn && !isSame && (
            <CodeDiff path={path} waitingHeight={waitingRows * ROW} only={since ? 'changed' : file.state}
              sides={since ?? sides} isWhole={isWhole} isSplit={isSplit && (!!since || file.state === 'changed')}
              zones={zones!} theme={theme} isSpaceHidden={isSpaceHidden}
              onComment={range => isHidden(range.side) || onComment({ ...range, path })}
              onPick={picked => onPick(picked && !isHidden(picked.side) ? { ...picked, path } : undefined)} />
          )}
        </div>
      )}
    </section>
  )
}
