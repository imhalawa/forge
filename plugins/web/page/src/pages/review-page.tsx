import { Badge } from '@fluentui/react-components'
import {
  ArrowLeftRegular, CheckmarkRegular, CommentRegular, LayoutColumnTwoRegular, LayoutRowTwoRegular, SendRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { folderOf } from '../library/plugin-needs'
import { useDraft } from '../library/use-draft'
import { type Picked, placeOf, type Rows } from '../library/selection'
import type { ReviewFile } from '../library/types'
import { usePickedText } from '../library/use-picking'
import { useReview } from '../library/use-review'
import { useMedia } from '../library/use-media'
import { useShortcuts } from '../library/use-shortcuts'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { type FileActions, FileDiff } from '../organisms/file-diff'
import { FileList } from '../organisms/file-list'

const SPLIT_QUERY = '(min-width: 1100px)'
const PICKED_WIDTH = 130
const PICKED_HEIGHT = 48

const versionsOf = (files: ReviewFile[]) =>
  Object.fromEntries(files.map(file => [file.path, file.version ?? '']))

export const ReviewPage = ({ review: reviewAddress, code }: { review: string; code: string }) => {
  const { review, diff, problem, isBusy, change } = useReview(reviewAddress, code)
  const { picked, clear } = usePickedText()
  const [path, setPath] = useState<string>()
  const draft = useDraft()
  const { writing } = draft
  const [question, setQuestion] = useState<Question>()
  const [isSplitWanted, setIsSplitWanted] = useState(true)
  const isWide = useMedia(SPLIT_QUERY)

  const files = review?.files ?? []
  const comments = review?.comments ?? []
  const at = Math.max(0, files.findIndex(file => file.path === path))
  const file = files[at]
  const patch = diff?.files.find(candidate => candidate.path === file?.path)
  const unsent = comments.filter(comment => !comment.isSent).length
  const view = isWide && isSplitWanted && file?.state === 'changed' ? 'split' : 'unified'

  const show = (next?: string) => {
    if (!next) return
    setPath(next)
    draft.keep()
    scrollTo(0, 0)
  }
  const begin = (rows: Rows | Picked, selected?: string) => {
    const place = placeOf(rows, patch?.patch ?? '', view, selected)
    if (!place) return
    const { start, end } = place
    const quoted = place.selected ?? place.code
    draft.write({ path: place.path, side: place.side, line: start, endLine: end, code: quoted, text: '' })
    clear()
    getSelection()?.removeAllRanges()
  }
  const actions: FileActions = {
    write: draft.write,
    type: draft.type,
    pick: rows => begin(rows),
    step: by => show(files[at + by]?.path),
    open: shown => void change('open-in-editor', { path: shown.path }),
    stage: shown => {
      const input = { path: shown.path, version: shown.version ?? '', isStaged: !shown.isStaged }
      void change('stage-file', input)
    },
    remove: comment => void change('change-review-comment', { change: 'delete', id: comment.id }),
    save: async (written, text) => {
      const version = files.find(candidate => candidate.path === written.path)?.version
      const input = {
        change: written.id ? 'edit' : 'add',
        id: written.id,
        path: written.path,
        line: written.line,
        endLine: written.endLine,
        code: written.code,
        side: written.side,
        version,
        text,
      }
      const isSaved = await change('change-review-comment', input)
      if (isSaved) draft.close()
    },
  }

  const send = () => {
    if (unsent > 0 && !writing && !isBusy) void change('send-review')
  }
  const staged = files.filter(shown => shown.isStaged)
  const isPart = staged.length > 0 && staged.length < files.length
  const approve = () => {
    const approveFiles = (chosen: ReviewFile[]) => void change('approve-review', { versions: versionsOf(chosen) })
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
    c: () => { if (picked) begin(picked, picked.selected) },
    n: () => actions.step(1),
    p: () => actions.step(-1),
    s: () => { if (file && !isBusy) actions.stage(file) },
    v: () => setIsSplitWanted(before => !before),
  })

  const isDone = review?.isApproved === true
  const isBlocked = isDone || isBusy || unsent > 0 || writing !== undefined || files.length === 0

  return (
    <main className="page">
      <header className="page-head">
        <Tool icon={<ArrowLeftRegular />} label="Back to the work" onPress={() => { location.hash = '#/work' }} />
        <h1>{review?.branch ?? 'Review'}</h1>
        {review?.isApproved && (
          <Badge size="large" appearance="tint" color="success" icon={<CheckmarkRegular />}>Approved</Badge>
        )}
        <span className="push" />
        {isWide && (
          <Tool
            icon={isSplitWanted ? <LayoutColumnTwoRegular /> : <LayoutRowTwoRegular />}
            label={isSplitWanted ? 'Show in one column' : 'Show side by side'}
            keys="v"
            onPress={() => setIsSplitWanted(before => !before)}
          />
        )}
        <Tool icon={<SendRegular />} label="Send the comments to the session that built this" keys="Ctrl or ⌘ Enter"
          text={unsent > 0 ? `Send ${unsent}` : 'Send'} isMain={unsent > 0}
          isDisabled={unsent === 0 || isBusy || writing !== undefined} onPress={send} />
        <Tool icon={<CheckmarkRegular />} label="Approve this change" text="Approve" isMain={unsent === 0}
          isDisabled={isBlocked} onPress={approve} />
      </header>
      <p className="muted folder">
        {folderOf(code)}{review?.base && ` compared with ${review.base}`}
        {files.length > 0 && `, ${staged.length} of ${files.length} staged`}
      </p>
      <ProblemNotice problem={problem} />
      {draft.isRefused && (
        <ProblemNotice problem={{ code: 'writing', message: 'Save or cancel the comment you are writing first.' }} />
      )}
      {diff?.isCut && <ProblemNotice problem={{ code: 'cut', message: 'The change is too large to show in full.' }} />}
      {!review && !problem && <Empty title="Reading the change" />}
      {review && !file && <Empty title="No changes to review" />}
      {file && (
        <div className="columns">
          <nav aria-label="Changed files">
            <FileList files={files} comments={comments} shown={file.path} onPick={show} />
          </nav>
          <FileDiff key={file.path} file={file} patch={patch?.patch} isBinary={patch?.isBinary}
            comments={comments.filter(comment => comment.path === file.path)}
            writing={writing?.path === file.path ? writing : undefined}
            view={view} at={at} amount={files.length} isBusy={isBusy} actions={actions} />
        </div>
      )}
      {picked && (
        <div className="picked" style={{
          left: Math.min(picked.x + 8, scrollX + document.documentElement.clientWidth - PICKED_WIDTH),
          top: Math.min(picked.y + 12, scrollY + innerHeight - PICKED_HEIGHT),
        }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain
            onPress={() => begin(picked, picked.selected)} />
        </div>
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
