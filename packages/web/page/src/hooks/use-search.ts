import { useEffect, useState } from 'react'

import { request } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import { type Found, foundIn } from '../domain/find'

export type Search = Added<{ query: string }>

const PAUSE = 300

const answerOf = async ({ plugin, pluginName, query }: Search, text: string) => {
  const answer = await request(query, `${plugin}:search`, { text }).catch(() => undefined)
  return { plugin, pluginName, answer }
}

export const useSearch = (searches: Search[], text: string): Found[] => {
  const [found, setFound] = useState<Found[]>([])
  const wanted = text.trim()
  const asked = searches.map(search => search.key).join()

  useEffect(() => {
    setFound([])
    if (!wanted) return undefined
    let isCurrent = true
    const timer = setTimeout(async () => {
      const answers = await Promise.all(searches.map(search => answerOf(search, wanted)))
      if (isCurrent) setFound(foundIn(answers))
    }, PAUSE)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [wanted, asked])

  return found
}
