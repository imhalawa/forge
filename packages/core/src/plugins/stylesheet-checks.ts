const COMMENTS = /\/\*[\s\S]*?\*\//gu
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(?<![-\w])(?:white|black)(?![-\w])/iu
const SIZE = /(?:^|;)\s*font(?:-size)?\s*:[^;]*?(?<![/\d.])(\d+(?:\.\d+)?)px/giu
const VIEWPORT = /\d(?:d|s|l)?v(?:w|h|min|max|i|b)\b/iu
const GROUPING = /^@(?:media|container|supports|layer)\b/u
const LEAST_TEXT = 13

type Rule = { selector: string; body: string }

const rulesOf = (css: string): Rule[] => {
  const rules: Rule[] = []
  let depth = 0
  let from = 0
  let opened = 0
  for (const match of css.matchAll(/[{}]/gu)) {
    if (match[0] === '{' && depth++ === 0) opened = match.index
    if (match[0] === '}' && --depth === 0) {
      rules.push({ selector: css.slice(from, opened).trim(), body: css.slice(opened + 1, match.index) })
      from = match.index + 1
    }
  }
  return rules.flatMap(rule => (GROUPING.test(rule.selector) ? rulesOf(rule.body) : [rule]))
}

const selectorsIn = (list: string): string[] => list.split(/,(?![^(]*\))/u).map(one => one.trim())

const problemsOfRule = ({ selector, body }: Rule, pluginId: string): string[] => {
  const own = new RegExp(`^\\.${pluginId}(?![a-z0-9])`, 'u')
  const sizes = [...body.matchAll(SIZE)].map(match => Number(match[1]))
  const found = [
    COLOUR.test(body) && 'a colour literal',
    sizes.some(size => size < LEAST_TEXT) && 'text under 13px',
    VIEWPORT.test(`${selector} ${body}`) && 'a viewport unit',
    !selectorsIn(selector).every(one => own.test(one)) && `a selector outside ${pluginId}`,
  ]
  return found.filter(problem => problem !== false).map(problem => `${problem} in "${selector}"`)
}

export const stylesheetProblems = (css: string, pluginId: string): string[] =>
  rulesOf(css.replace(COMMENTS, '')).flatMap(rule => problemsOfRule(rule, pluginId))
