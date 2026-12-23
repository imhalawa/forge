import type { Settings } from '../settings'

const RUN_PREFIX = 'delivery:'
const KEY_SLOT = '{key}'
const PULL_SEGMENT = 'pull'
const NUMBER = /^\d+$/u

const fill = (template: string, values: Record<string, string>): string =>
  Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, value), template)

export const runAddress = (key: string): string => `${RUN_PREFIX}${key}`

export const partAddress = (key: string, part: string): string => `${RUN_PREFIX}${key}/${part}`

export const parseRunAddress = (address: string): { key: string; part?: string } => {
  const [key = '', part] = address.slice(RUN_PREFIX.length).split('/')
  return { key, part }
}

export const ticketAddress = (settings: Settings, key: string): string => fill(settings.ticketAddress, { key })

export const keyOfTicketAddress = (settings: Settings, address: string): string | undefined => {
  const [prefix = '', suffix = ''] = settings.ticketAddress.split(KEY_SLOT)
  if (!address.startsWith(prefix) || !address.endsWith(suffix)) return undefined

  const key = address.slice(prefix.length, address.length - suffix.length)
  return key || undefined
}

export const changeAddress = (settings: Settings, url: string | null | undefined): string | undefined => {
  if (!url || !URL.canParse(url)) return undefined

  const [, owner, repo, kind, number = ''] = new URL(url).pathname.split('/')
  if (!owner || !repo || kind !== PULL_SEGMENT || !NUMBER.test(number)) return undefined
  return fill(settings.changeAddress, { owner, repo, number })
}

export const sessionRunner = (address: string) => ({ kind: 'session', id: address })

export const folderAddress = (settings: Settings, folder: string): string =>
  fill(settings.folderAddress, { folder })
