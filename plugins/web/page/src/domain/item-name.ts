export type ItemName = { code?: string; title: string }

const CODE_FIRST = /^(#\d+|[A-Z][A-Z\d]*-\d+) (.+)$/u

export const nameIn = (label: string): ItemName => {
  const [, code, title] = CODE_FIRST.exec(label) ?? []
  return title ? { code, title } : { title: label }
}

export const titleIn = (label: string): string => nameIn(label).title
