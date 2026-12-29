export type ItemName = { code?: string; title: string }

const CODE_FIRST = /^(#\d+|[A-Z][A-Z\d]*-\d+) (.+)$/u

export const WORD_START = /(?<=[a-z0-9])(?=[A-Z])|(?<=[/_-])|(?<=[^/])(?=\.[^./]*\.)/

const ADDRESS_ONLY = /^[a-z][a-z-]*:(\S+)$/u

export const plainLabel = (label: string): string => ADDRESS_ONLY.exec(label)?.[1] ?? label

export const nameIn = (label: string): ItemName => {
  const [, code, title] = CODE_FIRST.exec(label) ?? []
  return title ? { code, title } : { title: plainLabel(label) }
}

export const titleIn = (label: string): string => nameIn(label).title
