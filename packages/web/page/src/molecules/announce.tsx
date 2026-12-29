import { useEffect, useRef, useState } from 'react'

import { type Entry, heardNow } from '../domain/heard'

const MOST_KEPT = 5

export const Announce = ({ entries }: { entries?: Entry[] }) => {
  const seen = useRef<Set<string>>(undefined)
  const [said, setSaid] = useState<Entry[]>([])

  useEffect(() => {
    if (!entries) return
    const heard = heardNow(seen.current, entries)
    seen.current = heard.seen
    if (heard.said.length > 0) setSaid(before => [...before, ...heard.said].slice(-MOST_KEPT))
  }, [entries])

  return (
    <div className="sr-only" role="log" aria-label="New activity">
      {said.map(({ id, words }) => <p key={id}>{words}</p>)}
    </div>
  )
}
