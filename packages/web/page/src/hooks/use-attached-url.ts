import { useEffect, useState } from 'react'

import { attachedFile } from '../core-client/core-client'

export const useAttachedUrl = (file: string): string | undefined => {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let made: string | undefined
    let isGone = false
    void attachedFile(file).then(blob => {
      if (isGone) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    }, () => undefined)
    return () => {
      isGone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [file])
  return url
}
