import type { Link, NewLink } from '../../../packages/sdk/src'
import { addressOf } from './keys'
import type { WorkItem } from './types'

export const CONTAINS = 'work.contains'
export const WAITS_ON = 'work.waits-on'
export const DELIVERS = 'work.delivers'

export type LinkChanges = {
  links: NewLink[]
  unlinks: NewLink[]
}

export type Found = {
  address: string
  key?: string
}

const idOf = ({ from, name, to }: NewLink): string => `${from} ${name} ${to}`

const changesBetween = (
  wanted: NewLink[],
  own: Link[],
  isJudged: (link: Link) => boolean,
): LinkChanges => {
  const wantedIds = new Set(wanted.map(idOf))
  const ownIds = new Set(own.map(idOf))

  const links = wanted.filter(link => !ownIds.has(idOf(link)))
  const stale = own.filter(link => isJudged(link) && !wantedIds.has(idOf(link)))
  const unlinks = stale.map(({ from, name, to }) => ({ from, name, to }))
  return { links, unlinks }
}

export const familyLinks = (items: WorkItem[], own: Link[]): LinkChanges => {
  const contains = items.flatMap(item => {
    if (!item.parent) return []
    return [{ from: addressOf(item.parent), name: CONTAINS, to: addressOf(item.key) }]
  })
  const waitsOn = items.flatMap(item => {
    const blockers = item.blockers ?? []
    return blockers.map(blocker => ({ from: addressOf(item.key), name: WAITS_ON, to: addressOf(blocker) }))
  })

  const read = new Set(items.map(item => addressOf(item.key)))
  const withBlockers = new Set(items.filter(item => item.blockers).map(item => addressOf(item.key)))
  const isJudged = (link: Link): boolean => {
    if (link.name === CONTAINS) return read.has(link.to)
    return link.name === WAITS_ON && withBlockers.has(link.from)
  }
  return changesBetween([...contains, ...waitsOn], own, isJudged)
}

export const deliveryLinks = (keys: string[], found: Found[], own: Link[]): LinkChanges => {
  const wanted = found.flatMap(({ address, key }) => {
    if (!key || !keys.includes(key)) return []
    return [{ from: addressOf(key), name: DELIVERS, to: address }]
  })

  const asked = new Set(keys.map(addressOf))
  const isJudged = (link: Link): boolean => link.name === DELIVERS && asked.has(link.from)
  return changesBetween(wanted, own, isJudged)
}
