import { type ReactNode, useEffect, useRef } from 'react'

import type { Side } from '../domain/review'
import type { monaco } from './editor-setup'
import type { DiffEditor } from './use-diff-editor'

export type Zone = { key: string; side: Side; line: number; node: ReactNode }

const KEPT_FROM_EDITOR = ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown', 'contextmenu']

let held: HTMLElement | undefined
let isWatching = false
const hold = (event: Event) => { held = event.target as HTMLElement }

const watchFocus = () => {
  if (isWatching) return
  isWatching = true
  document.addEventListener('focusin', hold)
  document.addEventListener('pointerdown', hold, true)
}

const refocus = (nodes: HTMLElement[]) => {
  if (document.activeElement !== document.body) return
  if (nodes.some(node => node.contains(held!))) held!.focus({ preventScroll: true })
}

const newNodes = () => {
  const outer = document.createElement('div')
  const inner = document.createElement('div')
  outer.className = 'zone'
  outer.append(inner)
  for (const type of KEPT_FROM_EDITOR) outer.addEventListener(type, event => event.stopPropagation())
  return { outer, inner }
}

const shownLine = (editor: DiffEditor, line: number): number => {
  const changes = editor.getLineChanges() ?? []
  let moved = 0
  for (const change of changes) {
    const { originalStartLineNumber: start, originalEndLineNumber: end } = change
    if (line < start) break
    if (end > 0 && line <= end) return change.modifiedEndLineNumber || change.modifiedStartLineNumber
    const removed = end === 0 ? 0 : end - start + 1
    const added = change.modifiedEndLineNumber === 0 ? 0 : change.modifiedEndLineNumber
      - change.modifiedStartLineNumber + 1
    moved += added - removed
  }
  return line + moved
}

export const useViewZones = (editor: DiffEditor | undefined, zones: Zone[], isSplit: boolean, computed: number) => {
  const nodes = useRef(new Map<string, ReturnType<typeof newNodes>>())
  useEffect(watchFocus, [])
  for (const zone of zones) {
    if (!nodes.current.has(zone.key)) nodes.current.set(zone.key, newNodes())
  }
  const places = JSON.stringify(zones.map(({ key, side, line }) => [key, side, line]))

  useEffect(() => {
    if (!editor) return
    const added = (JSON.parse(places) as [string, Side, number][]).map(([key, side, line]) => {
      const isOnOld = side === 'old' && isSplit
      const one = isOnOld ? editor.getOriginalEditor() : editor.getModifiedEditor()
      const { outer, inner } = nodes.current.get(key)!
      const zone: monaco.editor.IViewZone = {
        afterLineNumber: side === 'old' && !isSplit ? shownLine(editor, line) : line,
        heightInPx: inner.offsetHeight || 96,
        domNode: outer,
      }
      let id = ''
      one.changeViewZones(accessor => { id = accessor.addZone(zone) })
      const watcher = new ResizeObserver(() => {
        if (!inner.offsetHeight || inner.offsetHeight === zone.heightInPx) return
        zone.heightInPx = inner.offsetHeight
        one.changeViewZones(accessor => accessor.layoutZone(id))
      })
      watcher.observe(inner)
      return () => {
        watcher.disconnect()
        one.changeViewZones(accessor => accessor.removeZone(id))
      }
    })
    const inners = [...nodes.current.values()].map(({ inner }) => inner)
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => refocus(inners)) })
    return () => {
      cancelAnimationFrame(frame)
      added.forEach(remove => remove())
    }
  }, [editor, places, isSplit, computed])

  return zones.map(zone => ({ ...zone, target: nodes.current.get(zone.key)!.inner }))
}
