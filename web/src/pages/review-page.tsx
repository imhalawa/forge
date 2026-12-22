import { Badge } from '@fluentui/react-components'
import { ArrowLeftRegular, ChatOffRegular, CommentRegular, LayoutColumnTwoRegular, LayoutRowTwoRegular, NavigationRegular, OpenRegular, SendRegular, WrenchRegular } from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { WebComment, WebFile, WebReview } from '../../../types'
import type { DiffView } from '../../../src/kit/components/diff/types'
import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { access, ask, type Link, problemOf } from '../library/api'
import { type Picked, pickedText, placeOf } from '../library/selection'
import { useMedia } from '../library/use-media'
import type { Writing } from '../molecules/comments'
import { Notice } from '../molecules/notice'
import { type FileActions, FileDiff } from '../organisms/file-diff'
import { FileList, inFolders } from '../organisms/file-list'
import { Columns } from './columns'

const READ_MS = 2_500
const SPLIT_QUERY = '(min-width: 1100px)'
const VIEW = 'forge-view'

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`
const commentsIn = (review: WebReview | undefined) => review?.files.flatMap(file => file.comments) ?? []

const keepSame = (before: WebReview | undefined, after: WebReview): WebReview => {
  if (!before) return after
  const known = new Map(before.files.map(file => [file.path, file]))
  const files = after.files.map(file => {
    const same = known.get(file.path)
    return same && JSON.stringify(same) === JSON.stringify(file) ? same : file
  })
  return { ...after, files }
}

export const ReviewPage = ({ worktree }: { worktree: string }) => {
  const link = useMemo<Link>(() => ({ ...access!, worktree }), [worktree])
  const [review, setReview] = useState<WebReview>()
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [wanted, setWanted] = useState<DiffView>(() => (localStorage.getItem(VIEW) === 'unified' ? 'unified' : 'split'))
  const [writing, setWriting] = useState<Writing>()
  const [picked, setPicked] = useState<Picked>()
  const [path, setPath] = useState<string>()
  const typed = useRef('')
  const latest = useRef(0)
  const shown = useRef<WebReview>(undefined)
  const isWide = useMedia(SPLIT_QUERY)
  const view: DiffView = isWide ? wanted : 'unified'

  const take = useCallback((after: WebReview) => {
    const sent = commentsIn(shown.current).filter(comment => comment.isSending)
    if (sent.length > 0) {
      const now = new Map(commentsIn(after).map(comment => [comment.id, comment.isSending]))
      if (sent.every(comment => !now.has(comment.id))) setMessage(`${plural(sent.length, 'comment')} arrived in the forge chat.`)
      else if (sent.some(comment => now.get(comment.id) === false)) setMessage('The forge chat did not take the comments. They are kept: send them again.')
    }
    shown.current = keepSame(shown.current, after)
    setReview(shown.current)
  }, [])

  const call = useCallback(async (action: string, body: object = {}): Promise<boolean> => {
    const turn = ++latest.current
    try {
      const after = await ask(link, action, body)
      if (turn === latest.current) take(after)
      setProblem('')
      return true
    } catch (error) {
      setProblem(problemOf(error))
      return false
    }
  }, [take, link])

  const act = useCallback(async (action: string, body: object = {}) => {
    setIsBusy(true)
    setMessage('')
    try { return await call(action, body) } finally { setIsBusy(false) }
  }, [call])

  const isActing = useRef(false)
  isActing.current = isBusy
  useEffect(() => {
    let timer = 0
    const refresh = async () => {
      clearTimeout(timer)
      if ((!document.hidden || !shown.current) && !isActing.current) await call('review')
      timer = window.setTimeout(refresh, READ_MS)
    }
    const onShow = () => { if (!document.hidden) void refresh() }
    void refresh()
    document.addEventListener('visibilitychange', onShow)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [call])


  const canLeaveBox = () => !typed.current.trim() || confirmLeave()
  const confirmLeave = () => { setMessage('Save or cancel the comment you are writing first.'); return false }
  const begin = useCallback((next: Writing) => {
    if (!canLeaveBox()) return
    typed.current = next.text
    setWriting(next)
    setPicked(undefined)
    setMessage('')
    getSelection()?.removeAllRanges()
  }, [])
  const stopWriting = useCallback(() => { typed.current = ''; setWriting(undefined) }, [])
  const diffOf = (path: string) => shown.current?.files.find(file => file.path === path)?.diff ?? ''

  const beginAt = useCallback((rows: Parameters<FileActions['onPick']>[0], selected?: string) => {
    const place = placeOf(rows, diffOf(rows.path), view, selected)
    if (place) begin({ ...place, text: '' })
  }, [begin, view])

  const show = useCallback((next: string | undefined) => {
    setWriting(before => before && { ...before, text: typed.current })
    setPicked(undefined)
    setPath(next)
    scrollTo(0, 0)
  }, [])
  const files = useMemo(() => inFolders(review?.files ?? []), [review])
  const at = Math.max(0, files.findIndex(file => file.path === path))
  const file = files[at]
  const step = useCallback((by: number) => { const next = files[at + by]; if (next) show(next.path) }, [files, at, show])
  const stage = useCallback(async (staged: WebFile) => {
    const next = staged.staged === 'all' ? undefined : [...files.slice(at + 1), ...files.slice(0, at)].find(candidate => candidate.staged !== 'all')
    if (await act('stage', { path: staged.path, version: staged.version }) && next) show(next.path)
  }, [files, at, act, show])

  const actions = useMemo<FileActions>(() => ({
    onPick: rows => beginAt(rows),
    onType: text => { typed.current = text },
    onSave: async ({ path, side, start, end, code, selected, id }, text) => {
      if (await act('comment', { path, side, start, end, code, selected, id, text })) stopWriting()
    },
    onCancel: stopWriting,
    onEdit: ({ isOutdated: _outdated, isSending: _sending, ...comment }: WebComment) => begin(comment),
    onDiscard: comment => { void act('discard', { id: comment.id }) },
    onStage: staged => { void stage(staged) },
    onStep: step,
  }), [act, begin, beginAt, stopWriting, stage, step])

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (target.closest('.picked')) return
      setPicked(undefined)
      for (const selecting of document.querySelectorAll<HTMLElement>('[data-selecting]')) if (!selecting.contains(target)) delete selecting.dataset.selecting
    }
    const onUp = () => setTimeout(() => setPicked(pickedText()))
    const onKeyUp = (event: KeyboardEvent) => { if (event.shiftKey || event.key === 'Shift') setPicked(pickedText()) }
    const onLeave = (event: BeforeUnloadEvent) => { if (typed.current.trim()) event.preventDefault() }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('keyup', onKeyUp)
    addEventListener('beforeunload', onLeave)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('keyup', onKeyUp)
      removeEventListener('beforeunload', onLeave)
    }
  }, [])

  const changeView = () => setWanted(before => {
    const after = before === 'split' ? 'unified' : 'split'
    localStorage.setItem(VIEW, after)
    return after
  })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).closest('textarea, input')) return
      if (event.key === 'c' && picked) { event.preventDefault(); beginAt(picked, picked.selected) }
      else if (event.key === 'n') step(1)
      else if (event.key === 'p') step(-1)
      else if (event.key === 's' && file && !isBusy) void stage(file)
      else if (event.key === 'v' && isWide) changeView()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [picked, beginAt, isWide, step, stage, file, isBusy])

  if (!review) return <Empty title={problem ? 'The review could not be read' : 'Reading the change'}>{problem}</Empty>

  const comments = commentsIn(review)
  const waiting = comments.filter(comment => !comment.isSending).length
  const isSending = comments.length > waiting
  const staged = files.filter(candidate => candidate.staged === 'all').length
  const isBuilding = review.state === 'building'
  const send = () => { if (canLeaveBox()) void act('send') }
  const orphan = writing && !files.some(candidate => candidate.path === writing.path)
  return (
    <>
      <header className="page-head review-head">
        <Tool icon={<ArrowLeftRegular />} label={`Back to ${review.ticket}`} onPress={() => { location.hash = `#/runs/${encodeURIComponent(review.ticket)}` }} />
        <h1><span className="muted">{review.ticket}</span> {review.name}</h1>
        {!review.isChatOpen && <Badge size="large" appearance="tint" color="warning" icon={<ChatOffRegular />}>Chat closed</Badge>}
        {isBuilding && <Badge size="large" appearance="tint" color="brand" icon={<WrenchRegular />}>Builder working</Badge>}
        <span className="push" />
        {isWide && <Tool icon={view === 'split' ? <LayoutColumnTwoRegular /> : <LayoutRowTwoRegular />} label={view === 'split' ? 'Show in one column' : 'Show side by side'} keys="v" onPress={changeView} />}
        <Tool icon={<OpenRegular />} label="Open in the editor" onPress={() => { void act('editor') }} />
        <Tool icon={<SendRegular />} label="Send the comments to the session that built this" text={isSending ? 'Sending' : waiting > 0 ? `Send ${waiting}` : 'Send'} isMain isDisabled={isBusy || waiting === 0} onPress={send} />
      </header>
      <Columns
        label="Changed files" isChosen={path !== undefined} isFull
        list={<><p className="list-head muted">{staged} of {plural(files.length, 'file')} staged</p><FileList files={files} shown={file?.path} onPick={show} /></>}
      >
        <div className="notices" role="status">
          <Notice text={problem} />
          <Notice intent="info" text={message} />
          {orphan && <Notice intent="warning" text="The file you are commenting on has no changes any more." />}
        </div>
        {path !== undefined && <div className="back"><Tool icon={<NavigationRegular />} label="All files" text="Files" onPress={() => show(undefined)} /></div>}
        {file ? <FileDiff key={file.path} file={file} view={view} writing={writing?.path === file.path ? writing : undefined} at={at} amount={files.length} isBusy={isBusy} actions={actions} />
          : <Empty title="No changes to review">This page updates when the builder changes something.</Empty>}
      </Columns>
      {picked && (
        <div className="picked" style={{ left: Math.min(picked.x, document.documentElement.clientWidth - 130), top: picked.y + 8 }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain onPress={() => beginAt(picked, picked.selected)} />
        </div>
      )}
    </>
  )
}
