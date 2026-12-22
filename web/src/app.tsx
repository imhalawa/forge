import { Badge, FluentProvider, MessageBar, MessageBarBody, webDarkTheme, webLightTheme } from '@fluentui/react-components'
import { ChatOffRegular, ChatRegular, CommentRegular, LayoutColumnTwoRegular, LayoutRowTwoRegular, OpenRegular, SendRegular, WrenchRegular } from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import type { WebComment, WebFile, WebReview } from '../../types'
import type { DiffView } from '../../src/kit/components/diff/types'
import { ask, readLink } from './api'
import type { Writing } from './comments'
import { type FileActions, FileDiff } from './file-diff'
import { FileTree } from './file-tree'
import { type Picked, pickedText, placeOf } from './selection'
import { Tool } from './tool'
import './app.css'

const READ_MS = 2_500
const SPLIT_QUERY = '(min-width: 1100px)'
const DARK_QUERY = '(prefers-color-scheme: dark)'
const READABLE = { fontSizeBase100: '13px', fontSizeBase200: '13px', lineHeightBase100: '16px', lineHeightBase200: '18px' }
const THEMES = { light: { ...webLightTheme, ...READABLE }, dark: { ...webDarkTheme, ...READABLE } }
const VIEW = 'forge-view'
const link = readLink()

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

const useMedia = (media: string) => {
  const query = useMemo(() => matchMedia(media), [media])
  const [isMatch, setIsMatch] = useState(query.matches)
  useEffect(() => {
    const listen = () => setIsMatch(query.matches)
    query.addEventListener('change', listen)
    return () => query.removeEventListener('change', listen)
  }, [query])
  return isMatch
}

const Page = () => {
  const [review, setReview] = useState<WebReview>()
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [wanted, setWanted] = useState<DiffView>(() => (localStorage.getItem(VIEW) === 'unified' ? 'unified' : 'split'))
  const [writing, setWriting] = useState<Writing>()
  const [picked, setPicked] = useState<Picked>()
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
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
    if (!link) return false
    const turn = ++latest.current
    try {
      const after = await ask(link, action, body)
      if (turn === latest.current) take(after)
      setProblem('')
      return true
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error))
      return false
    }
  }, [take])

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

  useEffect(() => { if (review) document.title = `${review.ticket} ${review.name}` }, [review?.ticket, review?.name])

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

  const toggleFold = useCallback((path: string) => setFolded(before => {
    const after = new Set(before)
    if (!after.delete(path)) after.add(path)
    return after
  }), [])

  const actions = useMemo<FileActions>(() => ({
    onPick: rows => beginAt(rows),
    onType: text => { typed.current = text },
    onSave: async ({ path, side, start, end, code, selected, id }, text) => {
      if (await act('comment', { path, side, start, end, code, selected, id, text })) stopWriting()
    },
    onCancel: stopWriting,
    onEdit: ({ isOutdated: _outdated, isSending: _sending, ...comment }: WebComment) => begin(comment),
    onDiscard: comment => { void act('discard', { id: comment.id }) },
    onStage: (file: WebFile) => { void act('stage', { path: file.path, version: file.version }) },
    onFold: toggleFold,
  }), [act, begin, beginAt, stopWriting, toggleFold])

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (target.closest('.picked')) return
      setPicked(undefined)
      for (const file of document.querySelectorAll<HTMLElement>('[data-selecting]')) if (!file.contains(target)) delete file.dataset.selecting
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

  const goTo = (path: string) => {
    if (folded.has(path)) toggleFold(path)
    document.getElementById(`file:${path}`)?.scrollIntoView({ block: 'start' })
  }
  const step = (by: number) => {
    const files = [...document.querySelectorAll<HTMLElement>('[data-file]')]
    const top = document.querySelector('.top')!.getBoundingClientRect().bottom
    const now = files.findLastIndex(file => file.getBoundingClientRect().top <= top + 16)
    files[Math.max(0, Math.min(files.length - 1, now + by))]?.scrollIntoView({ block: 'start' })
  }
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
      else if (event.key === 'v' && isWide) changeView()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [picked, beginAt, isWide])

  if (!link) return <main className="empty"><h1>Open a review from forge</h1><p>Press the code icon beside a change in the forge pane.</p></main>
  if (!review) return <main className="empty"><h1>{problem ? 'The review could not be read' : 'Reading the change'}</h1><p>{problem}</p></main>

  const comments = commentsIn(review)
  const waiting = comments.filter(comment => !comment.isSending).length
  const isSending = comments.length > waiting
  const staged = review.files.filter(file => file.staged === 'all').length
  const isBuilding = review.state === 'building'
  const send = () => { if (canLeaveBox()) void act('send') }
  const orphan = writing && !review.files.some(file => file.path === writing.path)
  return (
    <>
      <header className="top">
        <h1><span className="muted">{review.ticket}</span> {review.name}</h1>
        <Badge size="large" appearance="tint" color={review.isChatOpen ? 'success' : 'warning'} icon={review.isChatOpen ? <ChatRegular /> : <ChatOffRegular />}>{review.isChatOpen ? 'Chat open' : 'Chat closed'}</Badge>
        {isBuilding && <Badge size="large" appearance="tint" color="brand" icon={<WrenchRegular />}>Builder working</Badge>}
        <span className="push" />
        {isWide && <Tool icon={view === 'split' ? <LayoutColumnTwoRegular /> : <LayoutRowTwoRegular />} label={view === 'split' ? 'Show in one column' : 'Show side by side'} keys="v" onPress={changeView} />}
        <Tool icon={<OpenRegular />} label="Open in the editor" onPress={() => { void act('editor') }} />
        <Tool icon={<SendRegular />} label="Send the comments to the session that built this" text={isSending ? 'Sending' : waiting > 0 ? `Send ${waiting}` : 'Send'} isMain isDisabled={isBusy || waiting === 0} onPress={send} />
      </header>
      <div className="news" role="status">
        {problem && <MessageBar intent="error"><MessageBarBody>{problem}</MessageBarBody></MessageBar>}
        {message && <MessageBar intent="info"><MessageBarBody>{message}</MessageBarBody></MessageBar>}
        {orphan && <MessageBar intent="warning"><MessageBarBody>The file you are commenting on has no changes any more.</MessageBarBody></MessageBar>}
      </div>
      <div className="body">
        <nav aria-label="Changed files">
          <p className="muted">{plural(review.files.length, 'file')}, {staged} staged</p>
          <FileTree files={review.files} onPick={goTo} />
        </nav>
        <main>
          {review.files.length === 0 && <div className="empty"><h1>No changes to review</h1><p>This page updates when the builder changes something.</p></div>}
          {review.files.map(file => (
            <FileDiff key={file.path} file={file} view={view} writing={writing?.path === file.path ? writing : undefined} isFolded={folded.has(file.path)} isBusy={isBusy} actions={actions} />
          ))}
        </main>
      </div>
      {picked && (
        <div className="picked" style={{ left: Math.min(picked.x, document.documentElement.clientWidth - 130), top: picked.y + 8 }}>
          <Tool icon={<CommentRegular />} label="Comment on the selected text" keys="c" text="Comment" isMain onPress={() => beginAt(picked, picked.selected)} />
        </div>
      )}
    </>
  )
}

const App = () => <FluentProvider className="app" theme={useMedia(DARK_QUERY) ? THEMES.dark : THEMES.light}><Page /></FluentProvider>

createRoot(document.getElementById('root')!).render(<App />)
