import { useEffect, useMemo, useState } from 'react'

export const useMedia = (media: string): boolean => {
  const query = useMemo(() => matchMedia(media), [media])
  const [isMatch, setIsMatch] = useState(query.matches)
  useEffect(() => {
    const listen = () => setIsMatch(query.matches)
    listen()
    query.addEventListener('change', listen)
    return () => query.removeEventListener('change', listen)
  }, [query])
  return isMatch
}
