const PREFIX = 'jira:'
const TICKET_KEY = /^[A-Z][A-Z0-9_]*-\d+$/u

export const isKey = (key: string): boolean => TICKET_KEY.test(key)

export const addressOf = (key: string): string => `${PREFIX}${key}`

export const keyOf = (address: string): string | undefined => {
  if (!address.startsWith(PREFIX)) return undefined
  const key = address.slice(PREFIX.length)
  return isKey(key) ? key : undefined
}
