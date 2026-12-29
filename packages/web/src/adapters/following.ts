import type { CoreEvent } from '@imhalawa/forge-sdk/core-types'

type Listener = (event: CoreEvent) => void
type Open = (names: string[], listener: Listener, opened: () => void) => () => void

const REMEMBERED = 1000

export const following = (open: Open, heard: Listener, graceMilliseconds = 1000) => {
  const seen = new Set<number>()
  const stops: (() => void)[] = []
  const once: Listener = event => {
    if (seen.has(event.id)) return
    seen.add(event.id)
    if (seen.size > REMEMBERED) seen.delete(seen.values().next().value!)
    heard(event)
  }
  return (names: string[]): void => {
    const older = stops.length
    const stopOlder = () => stops.slice(0, older).forEach(stop => stop())
    stops.push(open(names, once, () => void setTimeout(stopOlder, graceMilliseconds)))
  }
}
