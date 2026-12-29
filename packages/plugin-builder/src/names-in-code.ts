const ASKED_NAME = /\.(?:request(?:Many|Everyone)?|useAsk|ask|act)(?:<[^(]*>)?\(\s*'([^']+)'/gu
const SENT_NAME = /name: '([^']+)',\s*(?:address|data)\b|\.publish\(\{ name: '([^']+)'/gu

const namesOf = (code: string, pattern: RegExp): string[] =>
  [...code.matchAll(pattern)].map(match => (match[1] ?? match[2])!)

export const askedIn = (code: string): string[] => namesOf(code, ASKED_NAME)

export const sentIn = (code: string): string[] => namesOf(code, SENT_NAME)
