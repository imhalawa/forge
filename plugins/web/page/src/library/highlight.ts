import { common, createLowlight } from 'lowlight'

import type { DiffLine, Segment } from '../../../../../src/kit/shared/diff-lines'

export type Piece = { text: string; isChanged: boolean; className?: string }
type Token = { text: string; className?: string }
type Tree = {
  type: string
  value?: string
  properties?: { className?: unknown }
  children?: Tree[]
}
type Lines = (DiffLine | { hunk: string })[]

const lowlight = createLowlight(common)
const ALIASES: Record<string, string> = {
  csproj: 'xml', props: 'xml', targets: 'xml', slnx: 'xml', mjs: 'js', cjs: 'js', mts: 'ts', cts: 'ts',
  jsonc: 'json', zsh: 'bash',
}

const languageOf = (path: string): string | undefined => {
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
  const language = ALIASES[extension] ?? extension
  return lowlight.registered(language) ? language : undefined
}

const flatten = (tree: Tree, className?: string): Token[] => {
  if (tree.type === 'text') return [{ text: tree.value ?? '', className }]
  const own = Array.isArray(tree.properties?.className) ? tree.properties.className.join(' ') : className
  return (tree.children ?? []).flatMap(child => flatten(child, own))
}

const tokensByLine = (language: string, text: string): Token[][] => {
  const lines: Token[][] = [[]]
  for (const token of flatten(lowlight.highlight(language, text) as Tree)) {
    token.text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push([])
      if (part) lines.at(-1)!.push({ ...token, text: part })
    })
  }
  return lines
}

export const highlight = (path: string, lines: Lines): Map<DiffLine, Token[]> => {
  const found = new Map<DiffLine, Token[]>()
  const language = languageOf(path)
  if (!language) return found
  const paint = (part: DiffLine[]) => {
    for (const kind of ['del', 'add'] as const) {
      const side = part.filter(line => line.kind === kind || line.kind === 'ctx')
      if (side.length === 0) continue
      const text = side.map(line => line.text).join('\n')
      tokensByLine(language, text).forEach((tokens, index) => found.set(side[index]!, tokens))
    }
  }
  let part: DiffLine[] = []
  for (const line of lines) {
    if (!('hunk' in line)) {
      part.push(line)
      continue
    }
    paint(part)
    part = []
  }
  paint(part)
  return found
}

export const piecesOf = (line: DiffLine, tokens: Token[] | undefined): Piece[] => {
  const segments: Segment[] = line.segments ?? [{ text: line.text, isChanged: false }]
  if (!tokens) return segments
  const pieces: Piece[] = []
  const waiting = tokens.map(token => ({ ...token }))
  for (const { text, isChanged } of segments) {
    let left = text
    while (left) {
      const token = waiting[0]
      if (!token) {
        pieces.push({ text: left, isChanged })
        break
      }
      const part = left.slice(0, token.text.length)
      pieces.push({ text: part, isChanged, className: token.className })
      left = left.slice(part.length)
      token.text = token.text.slice(part.length)
      if (!token.text) waiting.shift()
    }
  }
  return pieces
}
