import type { Side } from './review-types'

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/u
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/gu
const TRAILING_RETURN = /\r$/u
const REPLACEMENT = '\ufffd'

const printable = (text: string): string => text.replaceAll('\t', '  ').replace(CONTROL, REPLACEMENT)

const linesOn = (patch: string, side: Side): Map<number, string> => {
  const found = new Map<number, string>()
  let oldLine = 0
  let newLine = 0
  let oldLeft = 0
  let newLeft = 0

  for (const raw of patch.split('\n')) {
    if (oldLeft <= 0 && newLeft <= 0) {
      const hunk = HUNK.exec(raw)
      if (!hunk) continue

      oldLine = Number(hunk[1])
      newLine = Number(hunk[3])
      oldLeft = Number(hunk[2] ?? 1)
      newLeft = Number(hunk[4] ?? 1)
      continue
    }
    const mark = raw.charAt(0)
    if (mark === '\\') continue

    const text = printable(raw.slice(1).replace(TRAILING_RETURN, ''))
    if (mark !== '+') {
      if (side === 'old') found.set(oldLine, text)
      oldLine++
      oldLeft--
    }
    if (mark !== '-') {
      if (side === 'new') found.set(newLine, text)
      newLine++
      newLeft--
    }
  }
  return found
}

export const diffText = (patch: string, side: Side, start: number, end: number): string | undefined => {
  const lines = linesOn(patch, side)
  const wanted = Array.from({ length: end - start + 1 }, (_, index) => lines.get(start + index))
  return wanted.every(line => line !== undefined) ? wanted.join('\n') : undefined
}
