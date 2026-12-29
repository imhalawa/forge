type PageIcon = 'work' | 'review'

export type OpenPage = { hash: string; title: string; icon: PageIcon }

const MOST_OPEN = 5

export const HOME = '#/home'

export const withPage = (pages: OpenPage[], page: OpenPage): OpenPage[] => {
  const at = pages.findIndex(open => open.hash === page.hash)
  if (at >= 0) return pages.with(at, page)
  return [...pages, page].slice(-MOST_OPEN)
}

export const tabbed = (pages: OpenPage[]): OpenPage[] =>
  pages.filter(({ icon }) => icon === 'work' || icon === 'review')

export const withoutPage = (pages: OpenPage[], hash: string): OpenPage[] => pages.filter(page => page.hash !== hash)

export const pageAfterClosing = (pages: OpenPage[], hash: string): string => {
  const at = pages.findIndex(page => page.hash === hash)
  return (pages[at + 1] ?? pages[at - 1])?.hash ?? HOME
}

export const taskHash = (task: string, item?: string): string => {
  const base = `#/work/${encodeURIComponent(task)}`
  return item && item !== task ? `${base}/${encodeURIComponent(item)}` : base
}
