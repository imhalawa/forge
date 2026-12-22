import { Badge } from '@fluentui/react-components'
import { ArrowLeftRegular, ChatOffRegular, CommentRegular, LayoutColumnTwoRegular, LayoutRowTwoRegular, NavigationRegular, OpenRegular, SendRegular, TextBulletListRegular, TextBulletListTreeRegular, WrenchRegular } from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { WebComment, WebFile, WebReview } from '../../../types'
import type { DiffView } from '../../../src/kit/components/diff/types'
import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { access, ask, type Link, problemOf } from '../library/api'
import { type FileLayout, inOrder } from '../library/file-order'
import { keep, recall, type ReviewMemory } from '../library/review-memory'
import { type Picked, pickedText, placeOf } from '../library/selection'
import { isTyping, useKept } from '../library/use-kept'
import { useMedia } from '../library/use-media'
import type { Writing } from '../molecules/comments'
import { Notice } from '../molecules/notice'
import { Approve } from '../organisms/approve'
import { type FileActions, FileDiff } from '../organisms/file-diff'
import { FileList } from '../organisms/file-list'
import { Shortcuts } from '../organisms/shortcuts'
import { Columns } from './columns'

const READ_MS = 2_500
const SPLIT_QUERY = '(min-width: 1100px)'
const PICKED_WIDTH = 130
const PICKED_HEIGHT = 48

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
  const [wanted, changeView] = useKept<DiffView>('forge-view', 'split', 'unified')
  const [layout, changeLayout] = useKept<FileLayout>('forge-files', 'list', 'tree')
  const [opened, setOpened] = useState<'approve' | 'shortcuts'>()
  const [memory, setMemory] = useState(() => recall(worktree))
  const [writing, setWriting] = useState<Writing>()
  const [picked, setPicked] = useState<Picked>()
  const [approved, setApproved] = useState<string>()
  const { path } = memory
  const typed = useRef('')
  const latest = useRef(0)
  const shown = useRef<WebReview>(undefined)
  const isWide = useMedia(SPLIT_QUERY)
  const remember = useCallback((change: (before: ReviewMemory) => Partial<ReviewMemory>) => setMemory(before => ({ ...before, ...change(before) })), [])
  useEffect(() => keep(worktree, memory), [worktree, memory])

  const files = useMemo(() => inOrder(review?.files ?? [], layout), [review, layout])
  const at = Math.max(0, files.findIndex(file => file.path === path))
  const file = files[at]
  const hasTwoSides = file?.status === 'modified' || file?.status === 'renamed'
  const view: DiffView = isWide && hasTwoSides ? wanted : 'unified'

  const take = useCallback((after: WebReview) => {
    const sent = commentsIn(shown.current).filter(comment => comment.isSending)
    if (sent.length > 0) {
      const now = new Map(commentsIn(after).map(comment => [comment.id, comment.isSending]))
      if (sent.every(comment => !now.has(comment.id))) {
        setMessage(`${plural(sent.length, 'comment')} arrived in the forge chat. Go on where you were: files that change get a mark.`)
        remember(before => ({ sent: [...before.sent, ...sent] }))
      }
      else if (sent.some(comment => now.get(comment.id) === false)) setMessage('The forge chat did not take the comments. They are kept: send them again.')
    }
    shown.current = keepSame(shown.current, after)
    setReview(shown.current)
  }, [remember])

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

  const look = useRef<WebFile>(undefined)
  look.current = file
  const noteLooked = useCallback(() => {
    const looked = look.current
    if (looked) remember(before => ({ seen: { ...before.seen, [looked.path]: looked.version } }))
  }, [remember])
  const show = useCallback((next: string | undefined) => {
    setWriting(before => before && { ...before, text: typed.current })
    setPicked(undefined)
    noteLooked()
    remember(() => ({ path: next, top: 0 }))
    scrollTo(0, 0)
  }, [noteLooked, remember])
  const changed = useMemo(() => new Set(files.filter(({ path: name, version }) => memory.seen[name] !== undefined && memory.seen[name] !== version).map(({ path: name }) => name)), [files, memory.seen])
  const sentHere = useMemo(() => memory.sent.filter(comment => comment.path === file?.path), [memory.sent, file?.path])

  const isRead = review !== undefined
  useEffect(() => {
    if (!isRead) return
    scrollTo(0, memory.top)
    const onScroll = () => remember(() => ({ top: scrollY }))
    document.addEventListener('scrollend', onScroll)
    return () => document.removeEventListener('scrollend', onScroll)
  }, [isRead])

  const send = useCallback(async () => {
    if (!canLeaveBox() || !commentsIn(shown.current).some(comment => !comment.isSending)) return
    noteLooked()
    await act('send')
  }, [act, noteLooked])
  const step = useCallback((by: number) => { const next = files[at + by]; if (next) show(next.path) }, [files, at, show])
  const stage = useCallback(async (staged: WebFile) => {
    const next = staged.staged === 'all' ? undefined : [...files.slice(at + 1), ...files.slice(0, at)].find(candidate => candidate.staged !== 'all')
    if (await act('stage', { path: staged.path, version: staged.version }) && next) show(next.path)
  }, [files, at, act, show])

  const actions = useMemo<FileActions>(() => ({
    onPick: rows => beginAt(rows),
    onType: text => { typed.current = text },
    onSave: async ({ path, side, start, end, code, selected, id }, text, isLast) => {
      if (!await act('comment', { path, side, start, end, code, selected, id, text })) return
      stopWriting()
      if (isLast) await send()
    },
    onHide: hidden => remember(before => ({ sent: before.sent.filter(comment => comment.id !== hidden.id) })),
    onCancel: stopWriting,
    onEdit: ({ isOutdated: _outdated, isSending: _sending, ...comment }: WebComment) => begin(comment),
    onDiscard: comment => { void act('discard', { id: comment.id }) },
    onStage: staged => { void stage(staged) },
    onStep: step,
  }), [act, begin, beginAt, stopWriting, stage, step, send, remember])

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (target.closest('.picked')) return
      setPicked(undefined)
      for (const selecting of document.querySelectorAll<HTMLElement>('[data-selecting]')) if (!selecting.contains(target)) delete selecting.dataset.selecting
    }
    const onUp = (event: PointerEvent) => {
      const isOnCode = (event.target as Element).closest('[data-row]') !== null
      setTimeout(() => setPicked(pickedText(isOnCode ? { x: event.clientX, y: event.clientY } : undefined)))
    }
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !(event.target as Element).closest('textarea, input') && !isBusy) { event.preventDefault(); void send(); return }
      if (isTyping(event)) return
      if (event.key === 'c' && picked) { event.preventDefault(); beginAt(picked, picked.selected) }
      else if (event.key === 'n') step(1)
      else if (event.key === 'p') step(-1)
      else if (event.key === 's' && file && !isBusy) void stage(file)
      else if (event.key === 'v' && isWide && hasTwoSides) changeView()
      else if (event.key === 'g') changeLayout()
      else if (event.key === 'e') void act('editor')
      else if (event.key === 'a') setOpened('approve')
      else if (event.key === '?') setOpened('shortcuts')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [picked, beginAt, isWide, hasTwoSides, step, stage, file, isBusy, send, act, changeView, changeLayout])

  if (!review) return <Empty title={problem ? 'The review could not be read' : 'Reading the change'}>{problem}</Empty>

  const comments = commentsIn(review)
  const waiting = comments.filter(comment => !comment.isSending).length
  const isSending = comments.length > waiting
  const staged = files.filter(candidate => candidate.staged === 'all').length
  const isBuilding = review.state === 'building'
  const shownFiles = review.files.map(({ path: name, staged: stagedNow, version }) => ({ path: name, staged: stagedNow, version }))
  const looked = JSON.stringify(shownFiles.map(({ path: name, version }) => [name, version]))
  const blocked = isBuilding ? 'The builder is still working' : review.state !== 'review' ? 'This change is not waiting for your review' : comments.length > 0 ? 'Send or delete your comments first'
    : files.length === 0 ? 'There are no changes to approve' : approved === looked ? 'Approved. The chat opens the pull request' : isBusy ? 'One moment' : ''
  const approve = async (isEverything: boolean) => {
    if (!canLeaveBox() || !await act('approve', { files: shownFiles, isEverything })) return
    setApproved(looked)
    remember(() => ({ sent: [], seen: {} }))
    setMessage('Approved. The forge chat commits the files and opens the pull request.')
  }
  const orphan = writing && !files.some(candidate => candidate.path === writing.path)
  return (
    <>
      <header className="page-head review-head">
        <Tool icon={<ArrowLeftRegular />} label={`Back to ${review.ticket}`} onPress={() => { location.hash = `#/runs/${encodeURIComponent(review.ticket)}` }} />
        <h1><span className="muted">{review.ticket}</span> {review.name}</h1>
        {!review.isChatOpen && <Badge size="large" appearance="tint" color="warning" icon={<ChatOffRegular />}>Chat closed</Badge>}
        {isBuilding && <Badge size="large" appearance="tint" color="brand" icon={<WrenchRegular />}>Builder working</Badge>}
        <span className="push" />
        {isWide && hasTwoSides && <Tool icon={view === 'split' ? <LayoutColumnTwoRegular /> : <LayoutRowTwoRegular />} label={view === 'split' ? 'Show in one column' : 'Show side by side'} keys="v" onPress={changeView} />}
        <Shortcuts isOpen={opened === 'shortcuts'} onOpen={isOpen => setOpened(isOpen ? 'shortcuts' : undefined)} />
        <Tool icon={<OpenRegular />} label="Open in the editor" keys="e" onPress={() => { void act('editor') }} />
        <Tool icon={<SendRegular />} label="Send the comments to the session that built this" keys="Ctrl or ⌘ Enter" text={isSending ? 'Sending' : waiting > 0 ? `Send ${waiting}` : 'Send'} isMain={waiting > 0} isDisabled={isBusy || waiting === 0} onPress={() => { void send() }} />
        <Approve files={files} blocked={blocked} isMain={waiting === 0} isOpen={opened === 'approve'} onOpen={isOpen => setOpened(isOpen ? 'approve' : undefined)} onApprove={isEverything => { void approve(isEverything) }} />
      </header>
      <Columns
        label="Changed files" isChosen={path !== undefined} isFull
        list={<>
          <div className="pane-head">
            <p className="muted">{staged} of {files.length} staged{changed.size > 0 && `, ${changed.size} changed since you looked`}</p>
            <Tool icon={layout === 'list' ? <TextBulletListTreeRegular /> : <TextBulletListRegular />} label={layout === 'list' ? 'Group by folder' : 'Show file names only'} keys="g" onPress={changeLayout} />
          </div>
          <FileList files={files} layout={layout} shown={file?.path} changed={changed} onPick={show} />
        </>}
      >
        <div className="notices" role="status">
          <Notice text={problem} />
          <Notice intent="info" text={message} />
          {orphan && <Notice intent="warning" text="The file you are commenting on has no changes any more." />}
        </div>
        {path !== undefined && <div className="back"><Tool icon={<NavigationRegular />} label="All files" text="Files" onPress={() => show(undefined)} /></div>}
        {file ? <FileDiff key={file.path} file={file} sent={sentHere} isChanged={changed.has(file.path)} view={view} writing={writing?.path === file.path ? writing : undefined} at={at} amount={files.length} isBusy={isBusy} actions={actions} />
          : <Empty title="No changes to review">This page updates when the builder changes something.</Empty>}
      </Columns>
      {picked && (
        <div className="picked" style={{ left: Math.min(picked.x + 8, scrollX + document.documentElement.clientWidth - PICKED_WIDTH), top: Math.min(picked.y + 12, scrollY + innerHeight - PICKED_HEIGHT) }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain onPress={() => beginAt(picked, picked.selected)} />
        </div>
      )}
    </>
  )
}
