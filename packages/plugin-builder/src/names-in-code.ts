const QUOTED_NAME = /(name: )?(['"`])([a-z][a-z0-9-]*)\2/gu
const ASKED_NAME = /\.request(?:Many|Everyone)?(?:<[^(]*>)?\(\s*'([^']+)'/gu
const SENT_NAME = /\.publish\(\{ name: '([^']+)'/gu

export type NamesInCode = {
  quoted: Set<string>
  sent: Set<string>
  used: Set<string>
}

const namesOf = (code: string, pattern: RegExp): string[] => [...code.matchAll(pattern)].map(match => match[1]!)

export const namesIn = (code: string): NamesInCode => {
  const quoted = new Set<string>()
  const sent = new Set<string>()

  for (const [, isField, , name] of code.matchAll(QUOTED_NAME)) {
    const names = isField ? sent : quoted
    names.add(name!)
  }
  return { quoted, sent, used: new Set([...namesOf(code, ASKED_NAME), ...namesOf(code, SENT_NAME)]) }
}
