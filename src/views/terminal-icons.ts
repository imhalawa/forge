export const FIX = '🔧'
export const REPLY = '📝'
export const FILES = '📄'
export const SEVERITY_ICON = { high: '🔺', medium: '🔶', low: '🔹' }
export const autoFixIcon = (isOn: boolean): string => `🤖 ${isOn ? '👀' : '💤'}`

const COMMENT = '💬'
const PULL_REQUEST = '🔀'

type Words = readonly (readonly [RegExp, string])[]

const swap = (words: Words) => (text: string): string => {
  const found = words.find(([pattern]) => pattern.test(text))
  return found ? text.replace(found[0], found[1]) : text
}

export const commentsTitle = swap([
  [/^(\d+) open comments?$/, `${COMMENT} $1`],
  [/^No open comments$/, `${COMMENT} 0`],
  [/^(\d+) resolved or outdated$/, `${COMMENT} $1`],
])

export const countIcons = swap([
  [/^(\d+) resolved or outdated$/, '✅ $1'],
  [/^outdated$/, '⌛'],
  [/^(\d+) of (\d+) merged$/, `${PULL_REQUEST} $1/$2`],
  [/^(\d+) of (\d+)( done| rules)?$/, '$1/$2'],
  [/^(\d+) pull requests$/, `${PULL_REQUEST} $1`],
  [/^no pull request$/, `${PULL_REQUEST} 0`],
])

export const stepIcons = swap([[/^(passed|running|queued|failed|waiting for you|not started) ?/, '']])

export const noteIcons = swap([
  [/^Skipped$/, '⏩'],
  [/^Merges after (.+) is in (\S+)$/, '⏳ $1 🚀 $2'],
  [/^Held: /, '✋ '],
])

export const statusIcons = swap([
  [/^Waiting on /, '👤 '],
  [/^Closed$/, '🚫'],
  [/^Draft$/, '🚧'],
])
