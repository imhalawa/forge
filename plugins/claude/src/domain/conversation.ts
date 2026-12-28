export type ChatMessage = {
  from: 'you' | 'agent'
  text: string
  at?: string
}

export type ChatStep = {
  tool: string
  about: string
  at?: string
}

export type Conversation = {
  messages: ChatMessage[]
  steps: ChatStep[]
}

type Block = {
  type?: string
  text?: string
  name?: string
  input?: Record<string, unknown>
}

type Entry = {
  type?: string
  isMeta?: boolean
  isSidechain?: boolean
  isCompactSummary?: boolean
  timestamp?: string
  message?: { content?: string | Block[] }
}

const REMINDER = /<system-reminder>[\s\S]*?<\/system-reminder>/gu
const MADE_BY_CLAUDE_CODE = /^<[a-z-]+[ >]/u
const LONGEST_ABOUT = 200
const TELLING_INPUTS = ['file_path', 'notebook_path', 'description', 'command', 'pattern', 'query', 'url', 'skill']

const entryOf = (line: string): Entry | undefined => {
  try {
    return JSON.parse(line) as Entry
  } catch {
    return undefined
  }
}

const blocksOf = ({ message }: Entry): Block[] => {
  const content = message?.content
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  return Array.isArray(content) ? content : []
}

const textOf = (blocks: Block[]): string => {
  const texts = blocks.filter(block => block.type === 'text').map(block => block.text ?? '')
  return texts.join('\n').replace(REMINDER, '').trim()
}

const aboutOf = (input: Record<string, unknown> = {}): string => {
  const name = TELLING_INPUTS.find(candidate => typeof input[candidate] === 'string')
  return name ? String(input[name]).slice(0, LONGEST_ABOUT) : ''
}

export type Teller = 'session' | 'sub-agent'

const isPartOfChat = ({ isMeta, isSidechain = false, isCompactSummary }: Entry, teller: Teller): boolean =>
  !isMeta && !isCompactSummary && isSidechain === (teller === 'sub-agent')

export const conversationIn = (lines: string[], teller: Teller = 'session'): Conversation => {
  const conversation: Conversation = { messages: [], steps: [] }

  for (const line of lines) {
    const entry = entryOf(line)
    if (!entry || !isPartOfChat(entry, teller)) continue
    if (entry.type !== 'user' && entry.type !== 'assistant') continue

    const blocks = blocksOf(entry)
    const at = entry.timestamp
    const text = textOf(blocks)
    const from = entry.type === 'user' ? 'you' : 'agent'
    const isWritten = from === 'agent' || !MADE_BY_CLAUDE_CODE.test(text)
    if (text && isWritten) conversation.messages.push({ from, text, at })

    for (const { type, name, input } of blocks) {
      if (type === 'tool_use' && name) conversation.steps.push({ tool: name, about: aboutOf(input), at })
    }
  }
  return conversation
}
