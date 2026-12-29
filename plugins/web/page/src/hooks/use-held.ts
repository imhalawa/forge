import { useState } from 'react'

import { type Held, isBehind } from '../domain/review-rules'
import type { Diff } from '../domain/review'

export const useHeld = (latest: Diff | undefined, version?: string) => {
  const [held, setHeld] = useState<Held>()
  if (!held && latest) setHeld({ diff: latest, version })
  const reload = () => setHeld(latest && { diff: latest, version })

  return { diff: held?.diff ?? latest, isBehind: isBehind(held, latest, version), reload }
}
