import { useState } from 'react'

import { type Held, isBehind } from '../domain/review-rules'
import type { Diff } from '../domain/review'

export const useHeld = (latest: Diff | undefined, version: string | undefined, refetch: () => Promise<void>) => {
  const [held, setHeld] = useState<Held>()
  if (!held && latest) setHeld({ diff: latest, version })
  const reload = () => void refetch().then(() => setHeld(undefined))

  return { diff: held?.diff ?? latest, isBehind: isBehind(held, latest, version), reload }
}
