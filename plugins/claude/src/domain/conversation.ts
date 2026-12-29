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
  attachment?: { type?: string; content?: unknown }
  message?: { content?: string | Block[] }
}

const REMINDER = /<system-reminder>[\s\S]*?<\/system-reminder>/gu
const MADE_BY_CLAUDE_CODE = /^<[a-z-]+[ >]/u
const COMMAND_NAME = /<command-name>(.*?)<\/command-name>/u
const COMMAND_ARGUMENTS = /<command-args>([\s\S]*?)<\/command-args>/u
const INTERRUPTED = /^\[Request interrupted by user( for tool use)?\]$/u
const HANDED_OVER = 'This message was sent to you while you were working. Answer it now, then go on:\n\n'
const SENT_BY_PLUGIN = new RegExp(
  '^The [\\w-]+ plugin sent a message:\\n([\\s\\S]*)\\n\\n'
    + 'This is how Claude Code surfaces a prompt a plugin [^\\n]*$',
  'u',
)
const QUESTION_TOOL = 'AskUserQuestion'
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

const typedIn = (text: string): string => {
  const command = text.match(COMMAND_NAME)?.[1]
  if (command) return [command, text.match(COMMAND_ARGUMENTS)?.[1]?.trim()].filter(Boolean).join(' ')
  if (MADE_BY_CLAUDE_CODE.test(text) || INTERRUPTED.test(text)) return ''
  return SENT_BY_PLUGIN.exec(text)?.[1] ?? text
}

const askedIn = (blocks: Block[]): string => {
  const asked = blocks.filter(({ type, name }) => type === 'tool_use' && name === QUESTION_TOOL)
  const questions = asked.flatMap(({ input }) => (input?.questions ?? []) as { question?: string }[])
  return questions.map(({ question }) => question ?? '').join('\n')
}

const handedOver = ({ attachment }: Entry): string => {
  if (attachment?.type !== 'hook_additional_context' || !Array.isArray(attachment.content)) return ''
  const texts = attachment.content.map(String).filter(text => text.startsWith(HANDED_OVER))
  return texts.map(text => text.slice(HANDED_OVER.length)).join('\n\n')
}

export type Teller = 'session' | 'sub-agent'

const isPartOfChat = ({ isMeta, isSidechain = false, isCompactSummary }: Entry, teller: Teller): boolean =>
  !isMeta && !isCompactSummary && isSidechain === (teller === 'sub-agent')

export const conversationIn = (lines: string[], teller: Teller = 'session'): Conversation => {
  const conversation: Conversation = { messages: [], steps: [] }

  for (const line of lines) {
    const entry = entryOf(line)
    if (!entry || !isPartOfChat(entry, teller)) continue
    const handed = handedOver(entry)
    if (handed) conversation.messages.push({ from: 'you', text: handed, at: entry.timestamp })
    if (entry.type !== 'user' && entry.type !== 'assistant') continue

    const blocks = blocksOf(entry)
    const at = entry.timestamp
    const written = textOf(blocks)
    const from = entry.type === 'user' ? 'you' : 'agent'
    const text = from === 'you' ? typedIn(written) : [written, askedIn(blocks)].filter(Boolean).join('\n')
    if (text) conversation.messages.push({ from, text, at })

    for (const { type, name, input } of blocks) {
      if (type === 'tool_use' && name) conversation.steps.push({ tool: name, about: aboutOf(input), at })
    }
  }
  return conversation
}
