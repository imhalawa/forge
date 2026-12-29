import { useCallback, useEffect, useMemo } from 'react'

import { act } from '../core-client/core-client'
import { useAppDispatch } from '../core-client/store'
import { shared } from '../core-client/view-slice'
import type { Layout, PageHeader, Question, Shell } from '../domain/shell'
import { headers, questions, titles, unsavedReports } from '../domain/shell-stores'
import { useAsked } from './use-asked'
import { useKept, useShared } from './use-kept'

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

export const useShell = (plugin: string, view: string, titled: string): Shell => {
  const dispatch = useAppDispatch()
  const layout = useCallback((mode: Layout) => {
    dispatch(shared({ name: 'chat-open', value: false }))
    dispatch(shared({ name: PAGE_LAYOUT, value: mode }))
  }, [dispatch])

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
  }), [plugin, view, titled, layout])
}
