import { createElement, type ReactNode, useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { act } from '../core-client/core-client'
import { useAppDispatch, useAppSelector } from '../core-client/store'
import { shared } from '../core-client/view-slice'
import type { Active } from '../domain/active'
import { titleKey } from '../domain/module-views'
import type { Layout, PageHeader, Panes, Question, Shell, ShownWidget } from '../domain/shell'
import {
  actives, headers, heads, host, panes, questions, slims, titles, unsavedReports,
} from '../domain/shell-stores'
import { useAsked } from './use-asked'
import { useKept, useShared } from './use-kept'
import { useNeedsYou } from './use-needs-you'
import { useTheme } from './use-theme'
import { useAdded } from './use-page-views'

export const PAGE_LAYOUT = 'page-layout'

export const ask = (plugin: string, question: Question): Promise<'yes' | 'other' | undefined> =>
  new Promise(resolve => {
    const answer = (given?: 'yes' | 'other') => {
      questions.set(plugin, undefined)
      resolve(given)
    }
    questions.get(plugin)?.answer()
    questions.set(plugin, { ...question, answer })
  })

const NO_PANES: Panes = { left: false, right: false, bottom: false }

const Widget = (props: { id: string }) => createElement(host.Widget!, props)

const Outline = (props: { address: string }) => createElement(host.Outline!, props)

const useWidgets = (): ShownWidget[] => {
  const { widgets } = useAdded()
  const told = useSyncExternalStore(titles.subscribe,
    () => widgets.map(({ key }) => titles.get(titleKey(key)) ?? '').join('\n'))
  return useMemo(() => {
    const names = told.split('\n')
    return widgets.map(({ key, title, icon, size }, index) =>
      ({ id: key, title: names[index] || title, icon, size }))
  }, [widgets, told])
}

const NOWHERE: Active = {}

const useActive = (): Active => useSyncExternalStore(actives.subscribe, () => actives.get('all') ?? NOWHERE)

const headOf = (view: string) => ({ children }: { children: ReactNode }) => {
  const slot = useSyncExternalStore(heads.subscribe, () => heads.get(view))
  return slot ? createPortal(children, slot) : children
}

const useEvents = (names: string[]) => {
  const told = useAppSelector(state => state.feed.told)
  return useMemo(() => told.filter(event => names.includes(event.name)), [told, names.join()])
}

export const useShell = (plugin: string, view: string, titled: string): Shell => {
  const dispatch = useAppDispatch()
  const layout = useCallback((mode: Layout) => {
    dispatch(shared({ name: 'chat-open', value: false }))
    dispatch(shared({ name: PAGE_LAYOUT, value: mode }))
  }, [dispatch])
  const Head = useMemo(() => headOf(view), [view])

  return useMemo((): Shell => ({
    useAsk: (name, address, input) =>
      useAsked(name ? 'request' : undefined, { name, address, input }),
    act: (name, address, input) => act(name, address, input),
    useKept: (key, first) => useKept(`${plugin}:${key}`, first),
    useContext: <Value>(name: string) => useShared<Value | undefined>(`context:${name}`, undefined),
    useLayout: () => useShared<Layout>(PAGE_LAYOUT, 'page')[0],
    layout,
    useHeader: (header: PageHeader) => {
      useEffect(() => headers.set(view, header))
      useEffect(() => () => headers.set(view, undefined), [])
    },
    title: text => queueMicrotask(() => titles.set(titled, text)),
    confirm: question => ask(plugin, question),
    unsaved: report => unsavedReports.set(plugin, report),
    useWidgets,
    Widget,
    Outline,
    useNeedsYou: () => useNeedsYou(useAdded().needsYou),
    useEvents,
    usePanes: () => useSyncExternalStore(panes.subscribe, () => panes.get('all') ?? NO_PANES),
    useActive,
    reveal: viewId => host.reveal?.(viewId),
    Head,
    useSlim: isSlim => {
      useEffect(() => slims.set(view, isSlim), [isSlim])
      useEffect(() => () => slims.set(view, undefined), [])
    },
    startWork: () => host.startWork?.(),
    useTheme: () => useTheme(),
  }), [plugin, view, titled, layout, Head])
}
