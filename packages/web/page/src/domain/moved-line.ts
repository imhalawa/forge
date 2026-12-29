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
