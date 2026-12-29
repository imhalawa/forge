import { CommentRegular } from '@fluentui/react-icons'
import { useCallback, useState } from 'react'
import { flushSync } from 'react-dom'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { sortedByFolder } from '../domain/file-groups'
import { folderOf } from '../domain/plugin-needs'
import { approvable, nextToReview, versionsOf } from '../domain/review-rules'
import type { LineRange, ReviewFile } from '../domain/review'
import { useDraft } from '../hooks/use-draft'
import { useMedia } from '../hooks/use-media'
import { useKept } from '../hooks/use-kept'
import { useLeftPane } from '../hooks/use-pane'
import type { Picked } from '../hooks/use-editor-input'
import { useResolved } from '../hooks/use-resolved'
import { useReview } from '../hooks/use-review'
import { reviewActions } from '../hooks/use-review-actions'
import type { ReviewLayout } from '../hooks/use-review-layout'
import { useReviewScroll } from '../hooks/use-review-scroll'
import { useShortcuts } from '../hooks/use-shortcuts'
import { useThreadJump } from '../hooks/use-thread-jump'
import { useWidth } from '../hooks/use-width'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { FileDiff } from '../organisms/file-diff'
import { FilesPane } from '../organisms/files-pane'
import { ReviewHead } from '../organisms/review-head'

const ROOM_FOR_TWO = 1400
const LEAST_FOR_TWO = 640
const NARROW = '(max-width: 759px)'
const PICKED_WIDTH = 130
const PICKED_HEIGHT = 48
const WRITING_FIRST = { code: 'writing', message: 'Save or cancel the comment you are writing first.' }

type Props = {
  address: string
  layout: ReviewLayout
  onLayout: (next: ReviewLayout) => void
  dock?: HTMLElement | null
}

export const ReviewPage = ({ address, layout, onLayout, dock }: Props) => {
  const used = useReview(address)
  const { review, diff, problem, isBusy, change } = used
  const [picked, setPicked] = useState<Picked & { path: string }>()
  const draft = useDraft()
  const { writing } = draft
  const scroll = useReviewScroll()
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const [behind, setBehind] = useState<ReadonlySet<string>>(new Set())
  const markBehind = useCallback((path: string, isBehind: boolean) => setBehind(before => {
    if (before.has(path) === isBehind) return before
    return new Set(before).symmetricDifference(new Set([path]))
  }), [])
  const [question, setQuestion] = useState<Question>()
  const [isSplitWanted, setIsSplitWanted] = useState<boolean>()
  const [width, measure] = useWidth()
  const isNarrow = useMedia(NARROW)
  const leftPane = useLeftPane()
  const [isListShown, setIsListShown] = useKept('tree-shown', true)

  const files = sortedByFolder(review?.files ?? [])
  const comments = review?.comments ?? []
  const resolved = useResolved(comments)
  const current = files.find(file => file.path === scroll.current) ?? files[0]
  const suggested = comments.filter(comment => comment.isSuggested).length
  const unsent = comments.filter(comment => !comment.isSent && !comment.isSuggested).length
  const canSplit = width >= LEAST_FOR_TWO
  const isSplit = canSplit && (isSplitWanted ?? width >= ROOM_FOR_TWO)
  const patchOf = (path: string) => diff?.files.find(file => file.path === path)
  const isOpen = (path: string) => {
    const isFolded = folded[path] ?? files.find(file => file.path === path)?.isReviewed
    return isFolded !== true
  }

  const open = (path: string, isNowOpen: boolean) => setFolded(before => ({ ...before, [path]: !isNowOpen }))
  const show = (path: string) => {
    open(path, true)
    requestAnimationFrame(() => scroll.goTo(path))
  }
  const toResolve = useThreadJump(files, comments, ({ id, path }) => {
    show(path)
    scroll.goToThread(id)
  })
  const step = (by: 1 | -1) => {
    const next = files[files.indexOf(current!) + by]
    if (next) show(next.path)
  }
  const unfold = (path: string) => setFolded(({ [path]: _, ...others }) => others)
  const marking = (file: ReviewFile, isReviewed: boolean) => {
    const next = isReviewed && !writing ? nextToReview(files, file.path) : undefined
    const opened = next ? { [next.path]: false } : {}
    flushSync(() => setFolded(before => ({ ...before, [file.path]: isReviewed, ...opened })))
    if (next) scroll.goTo(next.path)
    else if (isReviewed && !writing) scroll.stayAt(file.path, file.path)
  }
  const begin = (range: LineRange & { path: string; selected?: string }) => {
    const { path, side, line, endLine, code, selected } = range
    const isPart = selected && code.includes(selected) && selected !== code.trim()
    draft.write({ path, side, line, endLine, code: isPart ? selected : code, text: '' })
    setPicked(undefined)
  }
  const actions = reviewActions({ review: used, draft, onMarking: marking, onSettled: file => unfold(file.path) })

  const changed = approvable(files)
  const reviewed = changed.filter(file => file.isReviewed)
  const isDone = review?.isApproved === true
  const isBlocked = isDone || isBusy || unsent > 0 || toResolve.threads > 0 || writing !== undefined
    || changed.length === 0 || behind.size > 0
  const send = () => {
    if (unsent > 0 && !writing && !isBusy) void change('send-review', { asThreads: true })
  }
  const ask = () => {
    if (files.length > 0 && !isBusy) void change('ask-agent-review')
  }
  const approve = () => {
    const approveFiles = (chosen: ReviewFile[]) => void change('approve-review', { versions: versionsOf(chosen) })
    const isPart = reviewed.length > 0 && reviewed.length < changed.length
    const all = { label: `Approve all ${changed.length} files`, run: () => approveFiles(changed) }
    setQuestion({
      title: 'Approve this change',
      text: 'The approved files are staged, as they are shown here.',
      yes: isPart ? `Approve the ${reviewed.length} reviewed` : all.label,
      run: () => approveFiles(isPart ? reviewed : changed),
      other: isPart ? all : undefined,
    })
  }

  useShortcuts({
    send,
    a: ask,
    c: () => { if (picked) begin(picked) },
    j: () => scroll.goToChange(1),
    k: () => scroll.goToChange(-1),
    n: () => step(1),
    p: () => step(-1),
    s: () => { if (current && !isBusy && !behind.has(current.path)) actions.mark(current) },
    v: () => setIsSplitWanted(!isSplit),
    f: () => onLayout('full'),
    z: () => onLayout('zen'),
  })

  const folder = folderOf(address)
  const foldAll = (isNowOpen: boolean) =>
    setFolded(Object.fromEntries(files.map(file => [file.path, !isNowOpen])))

  return (
    <main className="review" data-layout={layout}>
      <ReviewHead name={folder.split('/').findLast(Boolean) ?? folder} folder={folder} branch={review?.branch}
        base={review?.base} reviewed={reviewed.length} amount={changed.length} unsent={unsent} suggested={suggested}
        {...toResolve} {...resolved.menu} isApproved={isDone} isBusy={isBusy}
        canSend={unsent > 0 && !isBusy && !writing} canApprove={!isBlocked}
        blocker={isDone ? undefined : writing !== undefined ? 'Finish your comment first'
          : unsent > 0 ? 'Send your comments first'
          : behind.size > 0 ? 'Reload the changed files first' : undefined}
        columns={canSplit ? (isSplit ? 'two' : 'one') : undefined} layout={layout} onLayout={onLayout}
        onColumns={() => setIsSplitWanted(!isSplit)} onChange={scroll.goToChange}
        onAsk={ask} onSend={send} onApprove={approve}
        isListShown={isListShown} onList={dock === undefined ? () => setIsListShown(!isListShown) : undefined} />
      <div className="review-body">
        {(dock !== undefined || (current || !review) && layout !== 'zen' && (isNarrow || isListShown)) && (
          <FilesPane dock={dock} pane={leftPane.sized()} isNarrow={isNarrow} files={files} comments={comments}
            shown={current?.path ?? ''} onPick={show} onFoldAll={foldAll} />
        )}
        <div className="review-code" ref={measure} onScroll={event => {
          setPicked(undefined)
          scroll.onScroll(event)
        }}>
          <ProblemNotice problem={problem} />
          {draft.isRefused && <ProblemNotice problem={WRITING_FIRST} />}
          {diff?.isCut && (
            <ProblemNotice problem={{ code: 'cut', message: 'The change is too large to show in full.' }} />
          )}
          {!review && !problem && <Empty title="Reading the change" />}
          {review && files.length === 0 && <Empty title="No changes to review" />}
          {files.map(file => (
            <FileDiff key={file.path} address={address} file={file} isBinary={patchOf(file.path)?.isBinary}
              isSplit={isSplit} isBusy={isBusy} actions={actions} onPick={setPicked} onComment={begin}
              comments={resolved.shown.filter(comment => comment.path === file.path)}
              writing={writing?.path === file.path ? writing : undefined} onBehind={markBehind}
              isOpen={isOpen(file.path)} onFlip={() => open(file.path, !isOpen(file.path))} />
          ))}
        </div>
      </div>
      {picked?.selected && (
        <div className="picked" style={{
          left: Math.min(picked.x + 8, document.documentElement.clientWidth - PICKED_WIDTH),
          top: Math.min(picked.y + 12, innerHeight - PICKED_HEIGHT),
        }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain
            onPress={() => begin(picked)} />
        </div>
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
