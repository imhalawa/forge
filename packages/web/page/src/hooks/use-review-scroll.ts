import { type UIEvent, useState } from 'react'

import { changeStops } from '../domain/change-stops'

const TOP_ROOM = 48
const FOLLOW_FRAMES = 240

const container = () => document.querySelector<HTMLElement>('.review-code')

const sections = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.review-code [data-file]')]

const topOf = (element: Element): number => element.getBoundingClientRect().top

const scrollBy = (top: number, room: number) => {
  const box = container()
  if (!box) return
  const isOwnScroll = box.scrollHeight > box.clientHeight
  const by = top - (isOwnScroll ? topOf(box) : 0) - room
  if (isOwnScroll) box.scrollBy(0, by)
  else scrollTo(0, scrollY + by)
}

const TAKEN_OVER = ['wheel', 'pointerdown', 'keydown']

let following = 0

const stopFollowing = () => cancelAnimationFrame(following)

const follow = (selector: string, frames = FOLLOW_FRAMES) => {
  following = requestAnimationFrame(() => {
    const element = document.querySelector<HTMLElement>(selector)
    const box = container()
    const isOff = element?.offsetHeight && box && Math.abs(topOf(element) - topOf(box) - TOP_ROOM) > 1
    if (isOff) scrollBy(topOf(element), TOP_ROOM)
    if (frames > 0) follow(selector, frames - 1)
  })
}

const stops = (): number[] =>
  sections()
    .filter(section => section.dataset.open === 'true')
    .flatMap(section => changeStops.get(section)?.() ?? [topOf(section) + TOP_ROOM])

export const useReviewScroll = () => {
  const [current, setCurrent] = useState<string>()

  const onScroll = (event: UIEvent<HTMLElement>) => {
    const line = topOf(event.currentTarget) + TOP_ROOM
    const passed = sections().findLast(section => topOf(section) <= line) ?? sections()[0]
    setCurrent(passed?.dataset.file)
  }
  const goTo = (path: string) => {
    setCurrent(path)
    const section = sections().find(one => one.dataset.file === path)
    if (section) scrollBy(topOf(section), 0)
  }
  const goToThread = (id: string) => {
    stopFollowing()
    for (const type of TAKEN_OVER) addEventListener(type, stopFollowing, { once: true, capture: true })
    follow(`.review-code [data-thread="${id}"]`)
  }
  const stayAt = (path: string, then: string) => requestAnimationFrame(() => {
    const section = sections().find(one => one.dataset.file === path)
    const box = container()
    if (section && box && topOf(section) < Math.max(topOf(box), 0)) scrollBy(topOf(section), 0)
    setCurrent(then)
  })
  const goToChange = (by: 1 | -1) => {
    const box = container()
    if (!box) return
    const line = Math.max(topOf(box), 0) + TOP_ROOM
    const all = stops()
    const next = by > 0 ? all.find(top => top > line + 1) : all.findLast(top => top < line - 1)
    if (next !== undefined) scrollBy(next, TOP_ROOM)
  }

  return { current, onScroll, goTo, stayAt, goToChange, goToThread }
}
