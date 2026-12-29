import { useKept } from './use-kept'

export type Pane = {
  width: number
  isHidden: boolean
  resize: (width: number) => void
  reset: () => void
  hide: (isHidden: boolean) => void
}

export const PANE_LEAST = 200
export const PANE_MOST = 640

export const usePane = (name: string, usual: number): Pane => {
  const [width, setWidth] = useKept(`${name}-width`, usual)
  const [isHidden, hide] = useKept(`${name}-hidden`, false)
  const resize = (next: number) => setWidth(Math.round(Math.min(PANE_MOST, Math.max(PANE_LEAST, next))))
  return { width, isHidden, resize, reset: () => setWidth(usual), hide }
}
