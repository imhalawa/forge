export const WORD_START = /(?<=[a-z0-9])(?=[A-Z])|(?<=[/_-])|(?<=[^/])(?=\.[^./]*\.)/

const ADDRESS_ONLY = /^[a-z][a-z-]*:(\S+)$/u

export const plainLabel = (label: string): string => ADDRESS_ONLY.exec(label)?.[1] ?? label

export const titleIn = plainLabel
