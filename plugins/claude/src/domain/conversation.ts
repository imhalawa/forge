import { callOf, finished, type Outcome, type ResultBlock, type ToolCall } from './tool-call'

export type ChatMessage = {
  from: 'you' | 'agent'
  text: string
  at?: string
}

export type ChatItem = Partial<ToolCall> & {
  id: string
  kind: 'you' | 'agent' | 'thinking' | 'tool'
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
  items: ChatItem[]
}

type Block = {
  type?: string
  text?: string
  name?: string
  input?: Record<string, unknown>
  id?: string
  tool_use_id?: string
  thinking?: string
  content?: ResultBlock['content']
  is_error?: boolean
}

type Entry = {
  type?: string
  subtype?: string
  content?: unknown
  uuid?: string
  toolUseResult?: Outcome
  isMeta?: boolean
  isSidechain?: boolean
  isCompactSummary?: boolean
  timestamp?: string
  attachment?: { type?: string; content?: unknown }
  message?: { content?: string | Block[] }
}

const REMINDER = /<system-reminder>[\s\S]*?<\/system-reminder>/gu
const MADE_BY_CLAUDE_CODE = /^<[a-z-]+[ >]/u
const COMMAND_NAME = /<command-name>(.*?)<\/command-name>/u
const COMMAND_ARGUMENTS = /<command-args>([\s\S]*?)<\/command-args>/u
const INTERRUPTED = /^\[Request interrupted by user( for tool use)?\]$/u
const HANDED_OVER = [
  'This message was sent to you while you were working. Answer it now, then continue your task:\n\n',
  'This message was sent to you while you were working. Answer it now, then go on:\n\n',
]
const SENT_BY_PLUGIN = new RegExp(
  '^The [\\w-]+ plugin sent a message:\\n([\\s\\S]*)\\n\\n'
    + 'This is how Claude Code surfaces a prompt a plugin [^\\n]*$',
  'u',
)
const QUESTION_TOOL = 'AskUserQuestion'
const COMMAND_OUTPUT = /<local-command-stdout>([\s\S]*?)<\/local-command-stdout>/u
const TERMINAL_STYLING = /\u001b\[[0-9;]*m/gu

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

const typedIn = (text: string): string => {
  const command = text.match(COMMAND_NAME)?.[1]
  if (command) return [command, text.match(COMMAND_ARGUMENTS)?.[1]?.trim()].filter(Boolean).join(' ')
  if (MADE_BY_CLAUDE_CODE.test(text) || INTERRUPTED.test(text)) return ''
  return SENT_BY_PLUGIN.exec(text)?.[1] ?? text
}

const handedOver = ({ attachment }: Entry): string => {
  if (attachment?.type !== 'hook_additional_context' || !Array.isArray(attachment.content)) return ''
  const texts = attachment.content.map(String).flatMap(text => {
    const heading = HANDED_OVER.find(one => text.startsWith(one))
    return heading ? [text.slice(heading.length)] : []
  })
  return texts.join('\n\n')
}

export type Teller = 'session' | 'sub-agent'

const isPartOfChat = ({ isMeta, isSidechain = false, isCompactSummary }: Entry, teller: Teller): boolean =>
  !isMeta && !isCompactSummary && isSidechain === (teller === 'sub-agent')

const commandItems = ({ content, timestamp: at }: Entry, key: string): ChatItem[] => {
  const line = String(content ?? '')
  const output = COMMAND_OUTPUT.exec(line)?.[1]?.replace(TERMINAL_STYLING, '').trim()
  if (output) return [{ id: key, kind: 'agent', text: `\`\`\`\n${output}\n\`\`\``, at }]
  const typed = COMMAND_NAME.test(line) ? typedIn(line) : ''
  return typed ? [{ id: key, kind: 'you', text: typed, at }] : []
}

const itemsIn = (entry: Entry, position: number, calls: Map<string, ChatItem>): ChatItem[] => {
  const at = entry.timestamp
  const key = entry.uuid ?? String(position)
  const handed = handedOver(entry)
  if (handed) return [{ id: key, kind: 'you', text: handed, at }]
  if (entry.subtype === 'local_command') return commandItems(entry, key)
  if (entry.type !== 'user' && entry.type !== 'assistant') return []

  const blocks = blocksOf(entry)
  if (entry.type === 'user') {
    for (const block of blocks) {
      const call = calls.get(block.tool_use_id ?? '')
      if (call) Object.assign(call, finished(call as ToolCall, block, entry.toolUseResult))
    }
    const typed = typedIn(textOf(blocks))
    return typed ? [{ id: key, kind: 'you', text: typed, at }] : []
  }

  return blocks.flatMap((block, index): ChatItem[] => {
    const id = block.id ?? `${key}.${index}`
    if (block.type === 'thinking') {
      return block.thinking ? [{ id, kind: 'thinking', text: block.thinking, at }] : []
    }
    if (block.type === 'text') {
      const text = textOf([block])
      return text ? [{ id, kind: 'agent', text, at }] : []
    }
    if (block.type !== 'tool_use' || !block.name) return []
    const call = callOf(block.name, block.input)
    const item: ChatItem = { id, kind: 'tool', text: call.about, at, ...call }
    calls.set(id, item)
    return [item]
  })
}

const saidIn = ({ kind, text, at, tool, questions }: ChatItem): ChatMessage[] => {
  if (kind === 'you' || kind === 'agent') return [{ from: kind, text, at }]
  if (tool !== QUESTION_TOOL) return []
  return [{ from: 'agent', text: (questions ?? []).map(({ question }) => question).join('\n'), at }]
}

export const conversationIn = (lines: string[], teller: Teller = 'session'): Conversation => {
  const calls = new Map<string, ChatItem>()
  const items: ChatItem[] = []

  for (const [position, line] of lines.entries()) {
    const entry = entryOf(line)
    if (entry && isPartOfChat(entry, teller)) items.push(...itemsIn(entry, position, calls))
  }
  const steps = items.flatMap(({ tool, about = '', at }) => (tool ? [{ tool, about, at }] : []))
  return { messages: items.flatMap(saidIn), steps, items }
}
