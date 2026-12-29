import { useEffect, useState } from 'react'
import type { Search as Contributed } from '@imhalawa/forge-sdk/contributes'

import { request } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import { type Found, foundIn, isAwaited } from '../domain/find'

export type Search = Added<Contributed>

const PAUSE = 150

const answerOf = async ({ plugin, title, icon, query }: Search, text: string) => {
  const answer = await request(query, `${plugin}:search`, { text }).catch(() => undefined)
  return { plugin, title, icon, answer }
}

export const useSearch = (searches: Search[], text: string) => {
  const [answered, setAnswered] = useState<{ key: string; found: Found[] }>({ key: '', found: [] })
  const wanted = text.trim()
  const key = searches.length > 0 ? `${searches.map(search => search.key).join()} ${wanted}` : ''

  useEffect(() => {
    if (!key) return undefined
    let isCurrent = true
    const timer = setTimeout(async () => {
      const answers = await Promise.all(searches.map(search => answerOf(search, wanted)))
      if (isCurrent) setAnswered({ key, found: foundIn(answers) })
    }, wanted ? PAUSE : 0)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [key])

  const plugins = new Set(searches.map(search => search.plugin))
  return { found: answered.found.filter(one => plugins.has(one.plugin)), isPending: isAwaited(key, answered.key) }
}
