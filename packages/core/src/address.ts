import { Problem } from '@imhalawa/forge-sdk/problem'

const LENGTH_LIMIT = 512
const SHOWN_LENGTH = 80
const ADDRESS = /^[a-z][a-z0-9-]*:\S/u
const LINK_NAME = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/u

export const checkAddress = (address: unknown): string => {
  const isAddress = typeof address === 'string' && address.length <= LENGTH_LIMIT && ADDRESS.test(address)
  if (isAddress) return address

  const shown = String(address).slice(0, SHOWN_LENGTH)
  throw new Problem('invalid-input', `"${shown}" is not an address such as plugin:thing.`)
}

export const checkLinkName = (name: unknown): void => {
  if (typeof name === 'string' && LINK_NAME.test(name)) return
  throw new Problem('invalid-input', `"${name}" is not a link name such as work.contains.`)
}

export const ownerOf = (address: string): string => address.slice(0, address.indexOf(':'))
