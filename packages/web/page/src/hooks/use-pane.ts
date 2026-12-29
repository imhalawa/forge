import { useSyncExternalStore } from 'react'

import {
  CENTRE_LEAST, PANE_LEAST, paneHeight, paneWidth, takenBeside, tallestPane, WIDE_CENTRE, widestPane,
} from '../domain/pane-width'
import { useKept } from './use-kept'

export type PaneSize = {
  width: number
  least?: number
  widest: number
  resize: (width: number) => void
  reset: () => void
}

export type Pane = {
  isHidden: boolean
  hide: (isHidden: boolean) => void
  sized: (taken?: number) => PaneSize
}

const onResize = (changed: () => void) => {
  addEventListener('resize', changed)
  return () => removeEventListener('resize', changed)
}

export const usePane = (name: string, usual: number, side: 'width' | 'height' = 'width'): Pane => {
  const [kept, setWidth] = useKept(`${name}-${side}`, usual)
  const [isHidden, hide] = useKept(`${name}-hidden`, false)
  const windowWidth = useSyncExternalStore(onResize, () => innerWidth)
  const sized = (taken = 0): PaneSize => {
    const isWide = side === 'width'
    const fit = (wanted: number) =>
      isWide ? paneWidth(wanted, windowWidth, taken) : paneHeight(wanted, innerHeight)
    const widest = isWide ? widestPane(windowWidth, taken) : tallestPane(innerHeight)
    const resize = (next: number) => setWidth(fit(next))
    return { width: fit(kept), widest, resize, reset: () => setWidth(usual) }
  }
  return { isHidden, hide, sized }
}

const NO_SESSION_WIDTH = 220
const LEFT_WIDTH = 320

export const useLeftPane = (): Pane => usePane('tree', LEFT_WIDTH)

type Docking = { isLeftDocked: boolean; isChatDocked: boolean; hasSession: boolean; isWide?: boolean }

export const sideSizes = (left: Pane, chat: Pane, { isLeftDocked, isChatDocked, hasSession, isWide }: Docking) => {
  const extra = isWide ? WIDE_CENTRE - CENTRE_LEAST : 0
  const beside = isWide ? left.sized().width : PANE_LEAST
  const chatSize = chat.sized(takenBeside(isLeftDocked ? beside : 0) + extra)
  const chatWidth = hasSession ? chatSize.width : NO_SESSION_WIDTH
  return { chatSize, chatWidth, leftSize: left.sized(takenBeside(isChatDocked ? chatWidth : 0) + extra) }
}
