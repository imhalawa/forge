import { ICON_META, type IconName } from '../kit'

const icon = (name: IconName): string => ICON_META[name]?.glyph ?? ''

export const FIX = '⚒'
export const REPLY = icon('draft')
export const FILES = icon('folder')
export const autoFixIcon = (isOn: boolean): string => `${FIX} ${icon(isOn ? 'bell' : 'bell-off')}`

type Words = readonly (readonly [RegExp, string])[]

const swap = (words: Words) => (text: string): string => {
  const found = words.find(([pattern]) => pattern.test(text))
  return found ? text.replace(found[0], found[1]) : text
}

export const commentsTitle = swap([
  [/^(\d+) open comments?$/, `${icon('comment')} $1`],
  [/^No open comments$/, `${icon('comment')} 0`],
  [/^(\d+) resolved or outdated$/, `${icon('comment')} $1`],
])

export const countIcons = swap([
  [/^(\d+) resolved or outdated$/, `${icon('done')} $1`],
  [/^outdated$/, icon('skipped')],
  [/^(\d+) of (\d+) merged$/, `${icon('merged')} $1/$2`],
  [/^(\d+) of (\d+)( done| rules)?$/, '$1/$2'],
  [/^(\d+) pull requests$/, `${icon('pr')} $1`],
  [/^no pull request$/, `${icon('pr')} 0`],
])

export const stepIcons = swap([[/^(passed|running|queued|failed|waiting for you|not started) ?/, '']])

export const noteIcons = swap([
  [/^Skipped$/, icon('skipped')],
  [/^Merges after (.+) is in (\S+)$/, `${icon('waits')} $1 ${icon('deploy')} $2`],
  [/^Held: /, `${icon('pause')} `],
])

export const statusIcons = swap([
  [/^Waiting on /, `${icon('waiting')} `],
  [/^Closed$/, icon('closed')],
  [/^Draft$/, icon('draft')],
])
