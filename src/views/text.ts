const EDITOR_APPS: Record<string, string> = { vscode: 'Visual Studio Code', cursor: 'Cursor', zed: 'Zed', idea: 'IntelliJ IDEA' }
const WHITESPACE = /\s+/u
const ZERO_WIDTH_SPACE = '​'
const LONG_WORD = /\S{17,}/gu
const BREAK_AFTER = /([/\-_.])/gu
const BREAK_BEFORE_CAPITAL = /([a-z])([A-Z])/gu
const GHERKIN_KEYWORDS: ReadonlyMap<string, string> = new Map([['GIVEN', 'Given'], ['WHEN', 'When'], ['AND', 'And'], ['BUT', 'But'], ['THEN', 'Then']])

export type GherkinStep = { keyword?: string; text: string }

export const editorCommand = (path: string, editor = 'vscode'): string[] | null => {
  if (editor === 'none' || !path) return null
  if (editor.includes('{path}')) return editor.trim().split(WHITESPACE).map(word => word.replaceAll('{path}', path))
  const app = EDITOR_APPS[editor]
  return app ? ['open', '-a', app, path] : null
}

export const splitPrefix = (title: string): { prefix?: string; rest: string } => {
  const trimmed = title.trim()
  const closing = trimmed.indexOf(']')
  const rest = trimmed.slice(closing + 1).trim()
  if (!trimmed.startsWith('[') || closing < 2 || !rest) return { rest: title }
  return { prefix: trimmed.slice(1, closing).trim(), rest }
}

export const withBreakPoints = (text: string): string =>
  text.replace(LONG_WORD, word => word
    .replace(BREAK_AFTER, `$1${ZERO_WIDTH_SPACE}`)
    .replace(BREAK_BEFORE_CAPITAL, `$1${ZERO_WIDTH_SPACE}$2`))

export const gherkin = (steps: string[] = []): GherkinStep[] =>
  steps.map(step => {
    const [first = '', ...rest] = step.trim().split(' ')
    const keyword = GHERKIN_KEYWORDS.get(first.toUpperCase())
    return keyword ? { keyword, text: rest.join(' ') } : { text: step.trim() }
  })

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
