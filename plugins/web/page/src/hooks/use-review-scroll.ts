import { type UIEvent, useState } from 'react'

const TOP_ROOM = 48
const CHANGED = '.line.add, .line.del'

const container = () => document.querySelector<HTMLElement>('.review-code')

const sections = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.review-code [data-file]')]

const topOf = (element: Element): number => element.getBoundingClientRect().top

const scrollBy = (element: Element, room: number) => {
  const box = container()
  if (!box) return
  const isOwnScroll = box.scrollHeight > box.clientHeight
  const by = topOf(element) - (isOwnScroll ? topOf(box) : 0) - room
  if (isOwnScroll) box.scrollBy(0, by)
  else scrollTo(0, scrollY + by)
}

const rowOf = (line: Element): Element => line.closest('.pair') ?? line

const changeStarts = (): Element[] => {
  const rows = [...new Set([...document.querySelectorAll(`.review-code :is(${CHANGED})`)].map(rowOf))]
  const followsChange = (row: Element) => rows.includes(row.previousElementSibling ?? row)
  return rows.filter(row => !followsChange(row))
}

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
    if (section) scrollBy(section, 0)
  }
  const goToChange = (by: 1 | -1) => {
    const box = container()
    if (!box) return
    const line = Math.max(topOf(box), 0) + TOP_ROOM
    const starts = changeStarts()
    const next = by > 0
      ? starts.find(start => topOf(start) > line + 1)
      : starts.findLast(start => topOf(start) < line - 1)
    if (next) scrollBy(next, TOP_ROOM)
  }

  return { current, onScroll, goTo, goToChange }
}
