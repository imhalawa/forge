import { useMemo, useState } from 'react'
import type { Shell } from '@imhalawa/forge-web/ui'

import type { Sides } from '../domain/diff-sides'
import type { ReviewFile } from '../domain/review'

const TEXT_QUERY = 'read-reviewed-text'

type Held = { isBehind: boolean; reload: () => void }

export const useSince = (shell: Shell, address: string, file: ReviewFile, held: Held, sides?: Sides) => {
  const [isWanted, setIsWanted] = useState(false)
  if (isWanted && !file.hasSince) setIsWanted(false)
  const isOn = isWanted && file.hasSince === true
  const input = { path: file.path, version: file.version }
  const marked = shell.useAsk<{ text?: string }>(isOn ? TEXT_QUERY : undefined, address, input).value?.text
  const since = useMemo(
    () => (isOn && marked !== undefined && sides ? { ...sides, original: marked } : undefined),
    [isOn, marked, sides],
  )
  const isSame = !held.isBehind && since !== undefined && since.original === since.modified
  const toggle = () => {
    if (!isOn && held.isBehind) held.reload()
    setIsWanted(!isOn)
  }
  return { isOn, since, isSame, toggle }
}
