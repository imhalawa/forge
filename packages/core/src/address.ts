import { Problem } from '@imhalawa/forge-sdk/problem'

const LENGTH_LIMIT = 512
const SHOWN_LENGTH = 80
const ADDRESS = /^[a-z][a-z0-9-]*:\S/u
const LINK_NAME = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/u

export const checkAddress = (address: unknown): string => {
  const isAddress = typeof address === 'string' && address.length <= LENGTH_LIMIT && ADDRESS.test(address)
  if (isAddress) return address

  const shown = String(address).slice(0, SHOWN_LENGTH)
  throw new Problem('invalid-input', `"${shown}" is not a valid address. Use the form <plugin>:<id>, such as notes:42.`)
}

export const checkLinkName = (name: unknown): void => {
  if (typeof name === 'string' && LINK_NAME.test(name)) return
  const form = 'Use the form <group>.<name>, such as work.contains.'
  throw new Problem('invalid-input', `"${name}" is not a valid link name. ${form}`)
}

export const ownerOf = (address: string): string => address.slice(0, address.indexOf(':'))
