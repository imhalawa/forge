import { paneWidth } from '../domain/pane-width'
import { useKept } from './use-kept'

export type Pane = {
  width: number
  isHidden: boolean
  resize: (width: number) => void
  reset: () => void
  hide: (isHidden: boolean) => void
}

export const usePane = (name: string, usual: number): Pane => {
  const [kept, setWidth] = useKept(`${name}-width`, usual)
  const [isHidden, hide] = useKept(`${name}-hidden`, false)
  const resize = (next: number) => setWidth(paneWidth(next, innerWidth))
  const width = paneWidth(kept, innerWidth)
  return { width, isHidden, resize, reset: () => setWidth(usual), hide }
}
