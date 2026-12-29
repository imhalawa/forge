const MENTION = /(^|\s)@(\S*)$/u
const MOST_OFFERED = 8

export const mentionIn = (draft: string): string | undefined => MENTION.exec(draft)?.[2]

export const filesFor = (files: string[], typed: string): string[] => {
  const wanted = typed.toLowerCase()
  const matching = files.filter(file => file.toLowerCase().includes(wanted))
  return matching.toSorted((one, two) => one.length - two.length).slice(0, MOST_OFFERED)
}

export const withMention = (draft: string, file: string): string =>
  draft.replace(MENTION, (_all, before: string) => `${before}@${file} `)
