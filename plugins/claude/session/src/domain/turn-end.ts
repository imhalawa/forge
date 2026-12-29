export type TurnEnd = {
  state: 'waiting' | 'idle'
  note?: string
}

const LONGEST_NOTE = 200
const FAILED = 'Claude stopped without an answer.'
const FENCED = /^\s*```[\s\S]*?(^\s*```|(?![\s\S]))/gmu
const LINE_MARK = /^(#{1,6}|>|[-*+]|\d+[.)])\s+/u
const LIST_ITEM = /^([-*+]|\d+[.)])\s+/u
const LINK = /\[([^\]]*)\]\([^)]*\)/gu
const EMPHASIS = /\*\*|__|`/gu
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[\p{Lu}"'(])/u
const QUESTION = /\?["')\]*_]*$/u

const plain = (line: string): string =>
  line.replace(LINE_MARK, '').replace(LINK, '$1').replace(EMPHASIS, '').trim()

const lastSentence = (line: string): string => plain(line).split(SENTENCE_BREAK).at(-1) ?? ''

const questionIn = (lines: string[]): string | undefined => {
  const beforeList = lines.findLast(line => !LIST_ITEM.test(line) && !line.startsWith('#'))
  const asked = [lines.at(-1), beforeList].map(line => lastSentence(line ?? ''))
  return asked.find(sentence => QUESTION.test(sentence))
}

export const turnEnd = (reason: string, answer: string): TurnEnd => {
  if (reason === 'aborted') return { state: 'idle' }
  if (reason !== 'answer') return { state: 'idle', note: FAILED }

  const lines = answer.replace(FENCED, '').split('\n').map(line => line.trim()).filter(Boolean)
  const question = questionIn(lines)
  if (question) return { state: 'waiting', note: question.slice(0, LONGEST_NOTE) }
  return { state: 'idle', note: plain(lines.at(-1) ?? '').slice(0, LONGEST_NOTE) || undefined }
}
