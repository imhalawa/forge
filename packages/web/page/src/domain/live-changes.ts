export type Changed = string[] | 'everything'

const END = '\n\n'
const DATA = 'data: '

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

type Params = { address?: string }

export const isStale = (params: object, changed: Changed, isAlwaysStale = false): boolean => {
  if (changed === 'everything') return true
  const { address } = params as Params
  return isAlwaysStale || !address || changed.includes(address)
}
