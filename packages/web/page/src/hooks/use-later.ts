import { useEffect, useRef } from 'react'

export const useLater = <Value extends { address: string; at: number }>(
  value: Value | undefined,
  address: string,
  act: (value: Value) => void,
) => {
  const seen = useRef(value?.at)
  useEffect(() => {
    if (!value || value.address !== address || value.at === seen.current) return
    seen.current = value.at
    act(value)
  }, [value?.at])
}
