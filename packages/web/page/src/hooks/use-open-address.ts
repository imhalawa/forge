import { request } from '../core-client/core-client'

export const useOpenAddress = (talk?: (address: string) => void) => (address: string): void => {
  const open = () => {
    location.hash = `#/open/${encodeURIComponent(address)}`
  }
  if (!talk) return open()
  request('read-session', address).then(session => (session ? talk(address) : open()), open)
}
