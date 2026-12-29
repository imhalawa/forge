export type Changed = string[] | 'everything'

const END = '\n\n'
const DATA = 'data: '
const BUILT_FROM_MANY = 'read-view'

export const messagesIn = (text: string) => {
  const messages = text.split(END)
  const rest = messages.pop() ?? ''
  return { messages, rest }
}

const narrowedTo = (data: string): string | undefined => {
  try {
    const { name, address } = JSON.parse(data) as { name?: string; address?: string }
    return name === 'view-updated' ? address : undefined
  } catch {
    return undefined
  }
}

export const widened = (changed: Changed, message: string): Changed => {
  if (changed === 'everything' || !message.startsWith(DATA)) return changed
  const address = narrowedTo(message.slice(DATA.length))
  return address ? [...changed, address] : 'everything'
}

type Params = { name?: string; address?: string }

export const isStale = (params: object, changed: Changed): boolean => {
  if (changed === 'everything') return true
  const { name, address } = params as Params
  return !address || name === BUILT_FROM_MANY || changed.includes(address)
}
