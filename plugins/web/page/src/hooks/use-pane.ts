import { paneHeight, paneWidth } from '../domain/pane-width'
import { useKept } from './use-kept'

export type Pane = {
  width: number
  isHidden: boolean
  resize: (width: number) => void
  reset: () => void
  hide: (isHidden: boolean) => void
}

export const usePane = (name: string, usual: number, side: 'width' | 'height' = 'width'): Pane => {
  const [kept, setWidth] = useKept(`${name}-${side}`, usual)
  const [isHidden, hide] = useKept(`${name}-hidden`, false)
  const fit = (wanted: number) => (side === 'width' ? paneWidth(wanted, innerWidth) : paneHeight(wanted, innerHeight))
  const resize = (next: number) => setWidth(fit(next))
  const width = fit(kept)
  return { width, isHidden, resize, reset: () => setWidth(usual), hide }
}
