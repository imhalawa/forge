import { useEffect, useState } from 'react'

import { DIFF_QUERY } from '../domain/plugin-needs'
import type { Diff } from '../domain/review'
import { useAsked } from '../hooks/use-asked'
import { FileDiff } from './file-diff'

type Props = Omit<Parameters<typeof FileDiff>[0], 'isWhole' | 'onWhole'> & {
  address: string
  onShown: (path: string, patch: string | undefined) => void
}

export const ReviewFileDiff = ({ address, onShown, ...props }: Props) => {
  const [isWhole, setIsWhole] = useState(false)
  const input = { path: props.file.path, isWhole: true }
  const whole = useAsked<Diff>(isWhole ? 'request' : undefined, { name: DIFF_QUERY, address, input })
  const full = isWhole ? whole.value?.files[0]?.patch : undefined

  const shown = full ?? props.patch
  useEffect(() => onShown(props.file.path, shown), [onShown, props.file.path, shown])

  return <FileDiff {...props} patch={shown} isWhole={isWhole} onWhole={() => setIsWhole(!isWhole)} />
}
