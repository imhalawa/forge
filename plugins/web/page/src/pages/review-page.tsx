import { CommentRegular } from '@fluentui/react-icons'
import { useCallback, useRef, useState } from 'react'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { type Picked, placeOf, type Rows } from '../domain/picked-text'
import { folderOf } from '../domain/plugin-needs'
import type { ReviewFile } from '../domain/review'
import { useDraft } from '../hooks/use-draft'
import { useMedia } from '../hooks/use-media'
import { usePickedText } from '../hooks/use-picking'
import { useReview } from '../hooks/use-review'
import { reviewActions } from '../hooks/use-review-actions'
import type { ReviewLayout } from '../hooks/use-review-layout'
import { useReviewScroll } from '../hooks/use-review-scroll'
import { useShortcuts } from '../hooks/use-shortcuts'
import { useWidth } from '../hooks/use-width'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { FileList } from '../organisms/file-list'
import { ReviewFileDiff } from '../organisms/review-file'
import { ReviewHead } from '../organisms/review-head'

const ROOM_FOR_TWO = 900
const LEAST_FOR_TWO = 640
const NARROW = '(max-width: 759px)'
const PICKED_WIDTH = 130
const PICKED_HEIGHT = 48
const WRITING_FIRST = { code: 'writing', message: 'Save or cancel the comment you are writing first.' }

type Props = { address: string; layout: ReviewLayout; onLayout: (next: ReviewLayout) => void }

const versionsOf = (files: ReviewFile[]) =>
  Object.fromEntries(files.map(file => [file.path, file.version ?? '']))

export const ReviewPage = ({ address, layout, onLayout }: Props) => {
  const used = useReview(address)
  const { review, diff, problem, isBusy, change } = used
  const { picked, clear } = usePickedText()
  const draft = useDraft()
  const { writing } = draft
  const scroll = useReviewScroll()
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const [question, setQuestion] = useState<Question>()
  const [isSplitWanted, setIsSplitWanted] = useState<boolean>()
  const [width, measure] = useWidth()
  const isNarrow = useMedia(NARROW)

  const shownPatches = useRef(new Map<string, string>())
  const onShown = useCallback((path: string, patch = '') => void shownPatches.current.set(path, patch), [])

  const files = review?.files ?? []
  const comments = review?.comments ?? []
  const current = files.find(file => file.path === scroll.current) ?? files[0]
  const suggested = comments.filter(comment => comment.isSuggested).length
  const unsent = comments.filter(comment => !comment.isSent && !comment.isSuggested).length
  const canSplit = width >= LEAST_FOR_TWO
  const isSplit = canSplit && (isSplitWanted ?? width >= ROOM_FOR_TWO)
  const patchOf = (path: string) => diff?.files.find(file => file.path === path)
  const viewOf = (file: ReviewFile) => (isSplit && file.state === 'changed' ? 'split' : 'unified')
  const isOpen = (path: string) => folded[path] !== true

  const open = (path: string, isNowOpen: boolean) => setFolded(before => ({ ...before, [path]: !isNowOpen }))
  const show = (path: string) => {
    open(path, true)
    requestAnimationFrame(() => scroll.goTo(path))
  }
  const step = (by: 1 | -1) => {
    const next = files[files.indexOf(current!) + by]
    if (next) show(next.path)
  }
  const staging = (file: ReviewFile) => {
    open(file.path, false)
    const at = files.findIndex(one => one.path === file.path)
    const next = [...files.slice(at + 1), ...files.slice(0, at)].find(one => !one.isStaged)
    if (next && !writing) show(next.path)
  }
  const begin = (rows: Rows | Picked, selected?: string) => {
    const file = files.find(one => one.path === rows.path)
    if (!file) return
    const shown = document.querySelector<HTMLElement>(`[data-file="${CSS.escape(file.path)}"]`)
    const view = shown?.querySelector('.pair') ? 'split' : 'unified'
    const place = placeOf(rows, shownPatches.current.get(file.path) ?? '', view, selected)
    if (!place) return
    const { path, side, start, end, code } = place
    draft.write({ path, side, line: start, endLine: end, code: place.selected ?? code, text: '' })
    clear()
    getSelection()?.removeAllRanges()
  }
  const actions = reviewActions({ review: used, draft, pick: rows => begin(rows), onStaged: staging })

  const staged = files.filter(file => file.isStaged)
  const isDone = review?.isApproved === true
  const isBlocked = isDone || isBusy || unsent > 0 || writing !== undefined || files.length === 0
  const send = () => {
    if (unsent > 0 && !writing && !isBusy) void change('send-review')
  }
  const ask = () => {
    if (files.length > 0 && !isBusy) void change('ask-agent-review')
  }
  const approve = () => {
    const approveFiles = (chosen: ReviewFile[]) => void change('approve-review', { versions: versionsOf(chosen) })
    const isPart = staged.length > 0 && staged.length < files.length
    const all = { label: `Approve all ${files.length} files`, run: () => approveFiles(files) }
    setQuestion({
      title: 'Approve this change',
      text: 'The approved files are staged, as they are shown here.',
      yes: isPart ? `Approve the ${staged.length} staged` : all.label,
      run: () => approveFiles(isPart ? staged : files),
      other: isPart ? all : undefined,
    })
  }

  useShortcuts({
    send,
    a: ask,
    c: () => { if (picked) begin(picked, picked.selected) },
    j: () => scroll.goToChange(1),
    k: () => scroll.goToChange(-1),
    n: () => step(1),
    p: () => step(-1),
    s: () => { if (current && !isBusy) actions.stage(current) },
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
        base={review?.base} staged={staged.length} amount={files.length} unsent={unsent} suggested={suggested}
        isApproved={isDone} isBusy={isBusy} canSend={unsent > 0 && !isBusy && !writing} canApprove={!isBlocked}
        columns={canSplit ? (isSplit ? 'two' : 'one') : undefined} layout={layout} onLayout={onLayout}
        onColumns={() => setIsSplitWanted(!isSplit)} onChange={scroll.goToChange}
        onAsk={ask} onSend={send} onApprove={approve} />
      <div className="review-body">
        {current && layout !== 'zen' && (
          <details className="review-files" open={!isNarrow}>
            <summary>Changed files ({files.length})</summary>
            <nav aria-label="Changed files">
              <FileList files={files} comments={comments} shown={current.path} onPick={show} onFoldAll={foldAll} />
            </nav>
          </details>
        )}
        <div className="review-code" ref={measure} onScroll={scroll.onScroll}>
          <ProblemNotice problem={problem} />
          {draft.isRefused && (
            <ProblemNotice problem={WRITING_FIRST} />
          )}
          {diff?.isCut && (
            <ProblemNotice problem={{ code: 'cut', message: 'The change is too large to show in full.' }} />
          )}
          {!review && !problem && <Empty title="Reading the change" />}
          {review && files.length === 0 && <Empty title="No changes to review" />}
          {files.map(file => (
            <ReviewFileDiff key={file.path} address={address} onShown={onShown} file={file}
              patch={patchOf(file.path)?.patch}
              isBinary={patchOf(file.path)?.isBinary} view={viewOf(file)} isBusy={isBusy} actions={actions}
              comments={comments.filter(comment => comment.path === file.path)}
              writing={writing?.path === file.path ? writing : undefined}
              isOpen={isOpen(file.path)} onFlip={() => open(file.path, !isOpen(file.path))} />
          ))}
        </div>
      </div>
      {picked && (
        <div className="picked" style={{
          left: Math.min(picked.x + 8, document.documentElement.clientWidth - PICKED_WIDTH),
          top: Math.min(picked.y + 12, innerHeight - PICKED_HEIGHT),
        }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain
            onPress={() => begin(picked, picked.selected)} />
        </div>
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
