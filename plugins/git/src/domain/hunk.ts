const HUNK_START = /(?<=\n)(?=@@ )/u
const RANGE = /^@@ -\d+(,\d+)? \+(\d+)(,\d+)? @@/u
const KEPT_HEADER = /^(diff --git |--- |\+\+\+ )/u
const EMPTY_SIDE = ',0'

const atNewLines = (range: string, before = '', line = '', after = ''): string =>
  before === EMPTY_SIDE || after === EMPTY_SIDE ? range : `@@ -${line}${before} +${line}${after} @@`

export const onlyHunk = (patch: string, range: string): string | undefined => {
  const [header = '', ...hunks] = patch.split(HUNK_START)
  const hunk = hunks.find(candidate => candidate.match(RANGE)?.[0] === range)
  if (!hunk) return undefined

  const kept = header.split('\n').filter(line => KEPT_HEADER.test(line))
  return `${kept.join('\n')}\n${hunk.replace(RANGE, atNewLines)}`
}
