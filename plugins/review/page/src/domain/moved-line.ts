type Quoted = { line?: number; endLine?: number; code?: string }

export const movedTo = (text: string, { line = 1, endLine = line, code }: Quoted) => {
  if (code === undefined) return undefined
  const lines = text.split('\n')
  const size = endLine - line + 1
  const found = lines
    .map((_, index) => index + 1)
    .filter(start => lines.slice(start - 1, start - 1 + size).join('\n') === code)
    .toSorted((one, other) => Math.abs(one - line) - Math.abs(other - line))[0]
  return found === undefined ? undefined : { line: found, endLine: found + size - 1 }
}

const SIMILAR = 0.6
const FEWEST_WORDS = 3

const wordsOf = (text: string): string[] => text.match(/\w+/gu) ?? []

const likeness = (one: string[], other: string[]): number => {
  const left = [...other]
  const shared = one.filter(word => {
    const at = left.indexOf(word)
    if (at >= 0) left.splice(at, 1)
    return at >= 0
  })
  return (2 * shared.length) / (one.length + other.length)
}

export const rewrittenTo = (text: string, { line = 1, endLine = line, code }: Quoted) => {
  const quoted = wordsOf(code ?? '')
  if (quoted.length < FEWEST_WORDS) return undefined
  const lines = text.split('\n')
  const size = endLine - line + 1
  const [best] = lines
    .map((_, index) => index + 1)
    .map(start => ({ start, score: likeness(quoted, wordsOf(lines.slice(start - 1, start - 1 + size).join('\n'))) }))
    .filter(({ score }) => score >= SIMILAR)
    .toSorted((one, other) => other.score - one.score || Math.abs(one.start - line) - Math.abs(other.start - line))
  return best && { line: best.start, endLine: best.start + size - 1 }
}

export const whereItWas = (text: string, { line = 1, endLine = line }: Quoted) => {
  const at = Math.min(endLine, text.split('\n').length)
  return { line: at, endLine: at }
}
