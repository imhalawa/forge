import type { Contributions } from '../domain/contributions'
import { spotOf } from '../domain/reveal'
import { useShared } from './use-kept'

type Openers = Record<'left' | 'right' | 'bottom', (key: string) => void>

export const useReveal = ({ views, containers }: Contributions, open: Openers) => {
  const [, setRevealed] = useShared<string | undefined>('revealed', undefined)

  return (key: string) => {
    const view = views.find(one => one.key === key)
    const spot = view && spotOf(view, containers)
    if (!spot) return
    if (spot.pane === 'page') location.hash = spot.hash
    else if (spot.pane === 'bottom') open.bottom(spot.tab)
    else {
      setRevealed(key)
      open[spot.pane](spot.container)
    }
  }
}
