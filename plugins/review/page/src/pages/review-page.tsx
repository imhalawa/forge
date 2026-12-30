import { CommentRegular } from '@fluentui/react-icons'
import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Announce, Empty, type Layout, ProblemNotice, Tool, type ViewProps } from '@imhalawa/forge-web/ui'

import { folderOf } from '../domain/address'
import { inReadingOrder } from '../domain/reading-order'
import { threadNews } from '../domain/thread-news'
import { approvable, nextToReview } from '../domain/review-rules'
import type { Folding, LineRange, Picking, ReviewFile, Shown } from '../domain/review'
import { useApprove } from '../hooks/use-approve'
import { useDraft } from '../hooks/use-draft'
import { useLater } from '../hooks/use-later'
import type { Picked } from '../hooks/use-editor-input'
import { useViewChoices } from '../hooks/use-view-choices'
import { useReview } from '../hooks/use-review'
import { reviewActions } from '../hooks/use-review-actions'
import { useReviewHeader } from '../hooks/use-review-header'
import { useReviewScroll } from '../hooks/use-review-scroll'
import { useShortcuts } from '../hooks/use-shortcuts'
import { useThreadJump } from '../hooks/use-thread-jump'
import { useWidth } from '../hooks/use-width'
import { FileDiff } from '../organisms/file-diff'
import { Overview } from '../organisms/overview'
import { TestRunDialog } from '../organisms/test-run'

const ROOM_FOR_TWO = 1400
const LEAST_FOR_TWO = 640
const PICKED_WIDTH = 130
const PICKED_HEIGHT = 48
const WRITING_FIRST = { code: 'writing', message: 'Save or cancel the comment you are writing first.' }

const ReviewPage = ({ shell, address = '' }: ViewProps) => {
  const used = useReview(shell, address)
  const { review, diff, problem, isBusy, change } = used
  const [isTestsShown, setIsTestsShown] = useState(false)
  const [picked, setPicked] = useState<Picked & { path: string }>()
  const draft = useDraft(shell, address)
  const approve = useApprove(shell, change)
  const { writing } = draft
  const scroll = useReviewScroll()
  const [folded, setFolded] = useState<Record<string, boolean>>(writing ? { [writing.path]: false } : {})
  const [behind, setBehind] = useState<ReadonlySet<string>>(new Set())
  const markBehind = useCallback((path: string, isBehind: boolean) => setBehind(before => {
    if (before.has(path) === isBehind) return before
    return new Set(before).symmetricDifference(new Set([path]))
  }), [])
  const [isSplitWanted, setIsSplitWanted] = useState<boolean>()
  const [width, measure] = useWidth()
  const layout = shell.useLayout()
  const [, tellSession] = shell.useContext<{ address: string; session?: string }>('session')
  const [, setShown] = shell.useContext<Shown>('review:shown')
  const [pick] = shell.useContext<Picking>('review:pick')
  const [fold] = shell.useContext<Folding>('review:fold')

  const { files, groups } = inReadingOrder(review?.files ?? [], review?.summary)
  const comments = review?.comments ?? []
  const choices = useViewChoices(shell, comments)
  const current = files.find(file => file.path === scroll.current) ?? files[0]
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
  const settled = (file: ReviewFile) => unfold(file.path)
  const actions = reviewActions({ shell, review: used, draft, onMarking: marking, onSettled: settled })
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
  const toggle = (next: Layout) => shell.layout(layout === next ? 'page' : next)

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
    f: () => toggle('full'),
    z: () => toggle('zen'),
  })

  const folder = folderOf(address)
  const name = folder.split('/').findLast(Boolean) ?? folder
  const foldAll = (isNowOpen: boolean) =>
    setFolded(Object.fromEntries(files.map(file => [file.path, !isNowOpen])))

  useLater(pick, address, ({ path }) => show(path))
  useLater(fold, address, ({ isOpen }) => foldAll(isOpen))
  const session = review?.session
  const isRead = review !== undefined
  useEffect(() => {
    if (isRead) tellSession({ address, session })
  }, [address, session, isRead, tellSession])
  const shownPath = current?.path
  useEffect(() => {
    if (shownPath) setShown({ address, path: shownPath })
  }, [address, shownPath, setShown])
  useEffect(() => shell.title(`Review ${name}`), [shell, name])
  useReviewHeader(shell, {
    name, folder, branch: review?.branch, base: review?.base, reviewed: reviewed.length, amount: changed.length,
    unsent, ...toResolve, ...choices.menu, isApproved: isDone, isBusy,
    canSend: unsent > 0 && !isBusy && !writing, canApprove: !isBlocked,
    blocker: isDone ? undefined : writing !== undefined ? 'Finish your comment first'
      : unsent > 0 ? 'Send your comments first'
      : behind.size > 0 ? 'Reload the changed files first' : undefined,
    columns: canSplit ? (isSplit ? 'two' : 'one') : undefined, layout, onLayout: toggle,
    onColumns: () => setIsSplitWanted(!isSplit), onChange: scroll.goToChange,
    tests: review?.tests, onTests: () => setIsTestsShown(true), onAsk: ask, onSend: send,
    onApprove: () => void approve(changed, reviewed, toResolve.suggested),
  })

  return (
    <main className="review" data-layout={layout}>
      <Announce key={address} entries={review && threadNews(comments)} />
      <div className="review-body">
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
          {review && files.length > 0 && (
            <Overview summary={review.summary} groups={groups} isBusy={isBusy} onShow={show} onAsk={ask} />
          )}
          {files.map(file => (
            <FileDiff key={file.path} shell={shell} address={address} file={file} isSplit={isSplit}
              latest={patchOf(file.path)} isBusy={isBusy} actions={actions}
              onPick={setPicked} onComment={begin}
              comments={choices.shown.filter(comment => comment.path === file.path)}
              writing={writing?.path === file.path ? writing : undefined} onBehind={markBehind}
              isOpen={isOpen(file.path)} onFlip={() => open(file.path, !isOpen(file.path))} />
          ))}
        </div>
      </div>
      {isTestsShown && review?.tests && (
        <TestRunDialog run={review.tests} onClose={() => setIsTestsShown(false)} />
      )}
      {picked?.selected && (
        <div className="picked" style={{
          left: Math.min(picked.x + 8, document.documentElement.clientWidth - PICKED_WIDTH),
          top: Math.min(picked.y + 12, innerHeight - PICKED_HEIGHT),
        }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain
            onPress={() => begin(picked)} />
        </div>
      )}
    </main>
  )
}

export default ReviewPage
