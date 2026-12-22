import type { DiffComment, DiffFile, DiffMessage, DiffProps, DiffSide, DiffView } from '../components/diff/types'
import { IconButton } from '../components/icon-button'
import { NERD_ICONS } from '../icons'
import { surfaceOf } from '../surface'
import { type Cell, layoutDiff, type VisualLine, wrapText } from './diff-layout'
import { diffLines, type DiffRow, diffRows, diffText, lineAt, targetOf } from './diff-lines'

type Target = { side: DiffSide; start: number; end: number }
type Draft = Target & { row: number; code: string; text: string }
type State = {
  path: string; cursor: number; scroll: number; anchor: number | null; side: DiffSide; view: DiffView
  mode: 'lines' | 'files' | 'send'; file: number; draft: Draft | null; wheel: number; hasKeys: boolean
}
type Key = { key: string; shift?: true; ctrl?: true; meta?: true }
type Pointer = { type: string; x: number; y: number; button?: string }

const HEAD_ROWS = 3
const SPLIT_FROM = 100
const BUTTON_COLUMNS = 6
const MARK_COLUMNS = 2
const NAMED_KEYS = new Set(['up', 'down', 'left', 'right', 'return', 'tab', 'backspace', 'delete', 'pageup', 'pagedown', 'home', 'end', 'insert', 'escape'])
const CARET = '▏'
const STATUS = { added: ['A', 'success'], modified: ['M', 'warning'], deleted: ['D', 'danger'], renamed: ['R', 'info'] } as const
const FILL = { add: 'successFill', del: 'dangerFill' } as const
const CHANGED = { add: 'successMark', del: 'dangerMark' } as const

const states = new WeakMap<object, State>()
const parsed = new WeakMap<object, { diff: string; view: DiffView; rows: DiffRow[] }>()

const clamp = (value: number, most: number) => Math.min(Math.max(value, 0), Math.max(0, most))
const rangeName = ({ start, end }: Target) => (start === end ? `Line ${start}` : `Lines ${start}-${end}`)

const fresh = (path: string, before?: State): State => ({
  path, cursor: 0, scroll: 0, anchor: null, side: 'new', view: before?.view ?? 'unified', mode: 'lines', file: 0, draft: null,
  wheel: before?.wheel ?? 0, hasKeys: before?.hasKeys ?? false,
})

const rowsFor = (surface: object, diff: string, view: DiffView): DiffRow[] => {
  const known = parsed.get(surface)
  if (known?.diff === diff && known.view === view) return known.rows
  const rows = diffRows(diffLines(diff), view)
  parsed.set(surface, { diff, view, rows })
  return rows
}

const rowOf = (rows: DiffRow[], comment: Target) => rows.findIndex(row => lineAt(row, comment.side) === comment.end)

const blockOf = (comment: DiffComment, width: number) => [
  `${comment.isOutdated ? NERD_ICONS.outdated : NERD_ICONS.comment}  ${rangeName(comment)}${comment.isOutdated ? ', the code changed since' : ''}`,
  ...wrapText(comment.text, width - 3).map(line => `   ${line}`),
]

export default function DiffSurface(p: DiffProps, surface: any) {
  const k = surfaceOf(surface.elements, 'terminal')
  const { color } = k.tokens
  const width = Math.max(20, surface.columns || 80)
  const known = states.get(surface)
  const state = known?.path === p.path ? known : fresh(p.path, known)
  if (!known) state.wheel = p.wheel ?? 0
  states.set(surface, state)

  const view: DiffView = width >= SPLIT_FROM ? state.view : 'unified'
  const rows = p.note ? [] : rowsFor(surface, p.diff, view)
  state.cursor = clamp(state.cursor, rows.length - 1)
  if (state.anchor !== null) state.anchor = clamp(state.anchor, rows.length - 1)

  const here = p.comments.filter(comment => comment.path === p.path)
  const blocks = new Map<number, string[]>()
  const stack = (row: number, lines: string[]) => blocks.set(row, [...(blocks.get(row) ?? []), ...lines])
  const codeWidth = width - MARK_COLUMNS
  for (const comment of here) stack(Math.max(0, rowOf(rows, comment)), blockOf(comment, codeWidth))
  if (state.draft) stack(clamp(state.draft.row, rows.length - 1), [
    `${NERD_ICONS.draft}  ${rangeName(state.draft)}`, ...wrapText(`${state.draft.text}${CARET}`, codeWidth - 3).map(line => `   ${line}`),
  ])
  const layout = layoutDiff(rows, view, codeWidth, blocks)

  const change = (next: Partial<State>) => {
    const after = { ...states.get(surface)!, ...next }
    states.set(surface, after)
    surface.setState(after)
  }
  const post = (message: DiffMessage) => surface.post(message)
  const under = here.filter(comment => Math.max(0, rowOf(rows, comment)) === state.cursor)
  const fileAt = p.files.findIndex(file => file.path === p.path)
  const file = p.files[fileAt]

  const open = (at: number) => {
    const next = p.files[at]
    if (next) { change({ mode: 'lines' }); post({ kind: 'open', path: next.path }) }
  }
  const write = () => {
    const target = targetOf(rows, view, state.side, state.anchor ?? state.cursor, state.cursor)
    const code = target && diffText(p.diff, target.side, target.start, target.end)
    if (code !== undefined) change({ draft: { ...target!, code, row: Math.max(state.cursor, state.anchor ?? 0), text: '' }, mode: 'lines' })
  }
  const save = () => {
    const { draft } = states.get(surface)!
    if (!draft?.text.trim()) return
    post({ kind: 'comment', path: p.path, side: draft.side, start: draft.start, end: draft.end, code: draft.code, text: draft.text.trim() })
    change({ draft: null, anchor: null })
  }
  const discard = () => { if (under[0]) post({ kind: 'discard', id: under.at(-1)!.id }) }
  const stage = () => { if (file) post({ kind: 'stage', path: p.path }) }
  const pickFiles = () => change({ mode: state.mode === 'files' ? 'lines' : 'files', file: Math.max(0, fileAt), scroll: state.scroll })
  const askSend = () => { if (p.comments.length) change({ mode: 'send' }) }
  const send = () => { post({ kind: 'send' }); change({ mode: 'lines' }) }

  type Button = { id: string; glyph: string; alt: string; run: () => void }
  const glyph = (name: keyof typeof NERD_ICONS, letter: string) => `${NERD_ICONS[name]} ${letter}`
  const buttons: Button[] = state.draft
    ? [{ id: 'save', glyph: `${NERD_ICONS.done} ↵ Save`, alt: 'Save the comment', run: save }, { id: 'cancel', glyph: `${NERD_ICONS.close} Cancel`, alt: 'Cancel the comment', run: () => change({ draft: null }) }]
    : state.mode === 'send'
      ? [{ id: 'yes', glyph: `${NERD_ICONS.send} ↵ Send`, alt: 'Send the comments', run: send }, { id: 'no', glyph: `${NERD_ICONS.close} Cancel`, alt: 'Do not send', run: () => change({ mode: 'lines' }) }]
      : state.mode === 'files'
        ? [{ id: 'open', glyph: glyph('file', '↵'), alt: 'Open the chosen file', run: () => open(states.get(surface)!.file) }, { id: 'files', glyph: glyph('close', 'f'), alt: 'Close the list', run: pickFiles }]
      : [
        { id: 'comment', glyph: glyph('comment', 'c'), alt: 'Comment on the selected lines', run: write },
        ...(under.length ? [{ id: 'discard', glyph: glyph('discard', 'x'), alt: 'Delete the comment here', run: discard }] : []),
        { id: 'stage', glyph: glyph(file?.staged === 'all' ? 'unstage' : 'stage', 's'), alt: file?.staged === 'all' ? 'Unstage this file' : 'Stage this file', run: stage },
        { id: 'files', glyph: glyph('files', 'f'), alt: 'List the files', run: pickFiles },
        ...(p.files.length > 1 ? [
          { id: 'previous', glyph: glyph('previous', 'p'), alt: 'Previous file', run: () => open(fileAt - 1) },
          { id: 'next', glyph: glyph('next', 'n'), alt: 'Next file', run: () => open(fileAt + 1) },
        ] : []),
        ...(width >= SPLIT_FROM ? [{ id: 'view', glyph: glyph('columns', 'v'), alt: view === 'split' ? 'Show in one column' : 'Show side by side', run: () => change({ view: view === 'split' ? 'unified' as const : 'split' as const, cursor: 0, scroll: 0, anchor: null }) }] : []),
        { id: 'editor', glyph: glyph('code', 'e'), alt: 'Open in the editor', run: () => post({ kind: 'editor' }) },
        ...(p.comments.length ? [{ id: 'send', glyph: glyph('send', '↵'), alt: 'Send the comments', run: askSend }] : []),
      ]
  const isAsking = state.mode === 'send' || !!state.draft
  const perRow = isAsking ? buttons.length : Math.max(1, Math.floor(width / BUTTON_COLUMNS))
  const buttonRows = Array.from({ length: Math.ceil(buttons.length / perRow) }, (_, at) => buttons.slice(at * perRow, (at + 1) * perRow))
  const hint = state.mode === 'send' ? p.sendQuestion : state.hasKeys ? '' : 'Click a line to use the keys.'
  const hintLines = hint ? wrapText(hint, width) : []
  const bodyRows = Math.max(1, p.rows - HEAD_ROWS - 1 - hintLines.length - buttonRows.length)

  const total = state.mode === 'files' ? p.files.length : layout.lines.length
  const lastScroll = Math.max(0, total - bodyRows)
  const wheel = p.wheel ?? 0
  if (wheel !== state.wheel) {
    states.set(surface, { ...state, wheel, scroll: clamp(state.scroll + wheel - state.wheel, lastScroll) })
    return DiffSurface(p, surface)
  }
  const scroll = clamp(state.scroll, lastScroll)

  const follow = (from: number, to: number) => (from < scroll ? from : to >= scroll + bodyRows ? clamp(to - bodyRows + 1, lastScroll) : scroll)
  const move = (to: number, isSelecting: boolean) => {
    const cursor = clamp(to, rows.length - 1)
    const start = layout.rowStart[cursor] ?? 0
    const end = start + (layout.codeLength[cursor] ?? 1) - 1 + (blocks.get(cursor)?.length ?? 0)
    change({ cursor, anchor: isSelecting ? state.anchor ?? state.cursor : null, scroll: follow(start, end), hasKeys: true })
  }

  surface.onKey((event: Key) => {
    const now = states.get(surface)!
    if (!now.hasKeys) change({ hasKeys: true })
    const isPlain = !event.ctrl && !event.meta
    if (now.draft) {
      const { draft } = now
      const type = (text: string) => change({ draft: { ...draft, text }, scroll: follow(layout.rowStart[draft.row] ?? 0, (layout.rowStart[draft.row + 1] ?? layout.lines.length)) })
      if (event.key === 'return') return event.shift || event.meta ? type(`${draft.text}\n`) : save()
      if (event.key === 'j' && event.ctrl) return type(`${draft.text}\n`)
      if (event.key === 'backspace') return draft.text ? type(Array.from(draft.text).slice(0, -1).join('')) : change({ draft: null })
      if (isPlain && !NAMED_KEYS.has(event.key)) type(draft.text + (event.key === 'space' ? ' ' : event.key.replaceAll(/\r\n?/g, '\n')))
      return
    }
    if (now.mode === 'send') return event.key === 'return' ? send() : change({ mode: 'lines' })
    const step = event.key === 'up' || event.key === 'k' || event.key === 'K' ? -1 : event.key === 'down' || event.key === 'j' || event.key === 'J' ? 1
      : event.key === 'pageup' ? -bodyRows : event.key === 'pagedown' ? bodyRows : event.key === 'home' ? -Infinity : event.key === 'end' ? Infinity : 0
    if (now.mode === 'files') {
      if (event.key === 'return') return open(now.file)
      if (event.key === 'f') return pickFiles()
      const next = clamp(now.file + step, p.files.length - 1)
      return step ? change({ file: next, scroll: follow(next, next) }) : undefined
    }
    if (step) return move(now.cursor + step, !!event.shift || event.key === 'J' || event.key === 'K')
    if (!isPlain) return
    if (event.key === 'return') return askSend()
    if (view === 'split' && (event.key === 'left' || event.key === 'right')) return change({ side: event.key === 'left' ? 'old' : 'new', anchor: null })
    buttons.find(button => button.glyph.endsWith(` ${event.key}`))?.run()
  })

  surface.onPointer((event: Pointer) => {
    const isDrag = event.type === 'move' && event.button === 'left'
    if ((event.type !== 'down' && !isDrag) || state.draft || state.mode === 'send') return
    const y = event.y - HEAD_ROWS
    if (!isDrag && (y < 0 || y >= bodyRows)) return
    if (state.mode === 'files') return isDrag ? undefined : open(scroll + y)
    const line = layout.lines[clamp(scroll + y, layout.lines.length - 1)]
    if (!line) return
    if (isDrag) return line.row === states.get(surface)!.cursor ? undefined : move(line.row, true)
    change({ cursor: line.row, anchor: null, hasKeys: true, scroll, side: view === 'split' && event.x < MARK_COLUMNS + layout.widths[0]! ? 'old' : 'new' })
  })

  const from = Math.min(state.anchor ?? state.cursor, state.cursor)
  const to = Math.max(state.anchor ?? state.cursor, state.cursor)

  const drawCell = (cell: Cell, column: number, line: VisualLine) => {
    const isPicked = line.row >= from && line.row <= to && (view === 'unified' || (column === 0) === (state.side === 'old'))
    const isEdit = cell.kind === 'add' || cell.kind === 'del'
    const fill = isEdit ? color[FILL[cell.kind as 'add' | 'del']] : undefined
    const used = Array.from(cell.gutter).length + cell.segments.reduce((sum, segment) => sum + Array.from(segment.text).length, 0)
    return (
      <k.Text key={`cell:${column}`} wrap="truncate-end">
        <k.Text {...(isPicked ? { inverse: true } : { color: isEdit ? color.text : color.muted, ...(fill ? { backgroundColor: fill } : {}) })}>{cell.gutter}</k.Text>
        {cell.segments.map((segment, at) => <k.Text key={`text:${at}`} color={color.text} {...(fill ? { backgroundColor: segment.isChanged ? color[CHANGED[cell.kind as 'add' | 'del']] : fill } : {})}>{segment.text}</k.Text>)}
        <k.Text {...(fill ? { backgroundColor: fill } : {})}>{' '.repeat(Math.max(0, layout.widths[column]! - used))}</k.Text>
      </k.Text>
    )
  }

  const drawLine = (line: VisualLine, at: number) => {
    const mark = line.isFirst && line.row === state.cursor ? '▸ ' : '  '
    return (
      <k.Box key={`line:${at}`} flexDirection="row" height={1}>
        <k.Text color={color.accent}>{mark}</k.Text>
        {line.block !== undefined ? <k.Text color={color.warning} wrap="truncate-end">{line.block || ' '}</k.Text>
          : line.hunk !== undefined ? <k.Text color={color.accent} wrap="truncate-end">{line.hunk}</k.Text>
            : line.cells.flatMap((cell, column) => [...(column ? [<k.Text key="rule" color={color.muted}>│</k.Text>] : []), drawCell(cell, column, line)])}
      </k.Box>
    )
  }

  const counts = (one: DiffFile) => [
    <k.Text key="added" color={color.success}>{`+${one.additions}`}</k.Text>, <k.Text key="removed" color={color.danger}>{`-${one.deletions}`}</k.Text>,
  ]
  const staged = (one: DiffFile) => one.staged === 'none' ? undefined
    : <k.Text key="staged" color={color.success}>{one.staged === 'all' ? `${NERD_ICONS.done}  staged` : `${NERD_ICONS.partial}  partly staged`}</k.Text>
  const said = (path: string) => {
    const count = p.comments.filter(comment => comment.path === path).length
    return count ? <k.Text key="comments" color={color.warning}>{`${NERD_ICONS.comment}  ${count}`}</k.Text> : undefined
  }

  const drawFile = (one: DiffFile, at: number) => {
    const [letter, role] = STATUS[one.status]
    return (
      <k.Box key={`file:${one.path}`} flexDirection="row" columnGap={1} height={1}>
        <k.Text color={color.accent}>{at === state.file ? '▸' : ' '}</k.Text>
        <k.Text color={color[role]}>{letter}</k.Text>
        <k.Box key="path" flexGrow={1} flexShrink={1} minWidth={0}><k.Text wrap="truncate-start" {...(at === state.file ? { weight: 'bold' } : {})}>{one.path}</k.Text></k.Box>
        <k.Box key="facts" flexDirection="row" columnGap={1} flexShrink={0}>{said(one.path)}{staged(one)}{counts(one)}</k.Box>
      </k.Box>
    )
  }

  const body = state.mode === 'files' ? p.files.slice(scroll, scroll + bodyRows).map((one, at) => drawFile(one, scroll + at))
    : p.note ? [
      <k.Text key="note" color={color.muted}>{p.note}</k.Text>,
      ...(blocks.get(0) ?? []).map((line, at) => <k.Text key={`note:${at}`} color={color.warning} wrap="truncate-end">{line || ' '}</k.Text>),
    ]
      : layout.lines.slice(scroll, scroll + bodyRows).map(drawLine)

  return (
    <k.Box flexDirection="column" height={p.rows} width={width}>
      <k.Text wrap="truncate-start" weight="bold">{p.path}</k.Text>
      <k.Box key="facts" flexDirection="row" columnGap={2} height={1}>
        <k.Text color={color.muted}>{`${fileAt + 1}/${p.files.length}`}</k.Text>
        {file && counts(file)}
        {file && staged(file)}
        {said(p.path)}
      </k.Box>
      <k.Text> </k.Text>
      <k.Box key="body" flexDirection="column" height={bodyRows} overflow="hidden">{body}</k.Box>
      <k.Text> </k.Text>
      {hintLines.map((line, at) => <k.Text key={`hint:${at}`} color={color.warning}>{line}</k.Text>)}
      {buttonRows.map((row, at) => (
        <k.Box key={`buttons:${at}`} flexDirection="row" columnGap={1} height={1}>
          {row.map(button => IconButton(k, { id: button.id, icon: button.id, alt: button.alt, glyph: button.glyph, onPress: button.run }))}
        </k.Box>
      ))}
    </k.Box>
  )
}
