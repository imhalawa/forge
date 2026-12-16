import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const REFERENCES_DIRECTORY = join(import.meta.dir, '..', '..', 'skills', 'cq-dotnet', 'references')
const CSHARP_REFERENCES = [
  'simplicity', 'types', 'collections', 'naming', 'syntax', 'nullability', 'errors-and-async', 'logging-and-comments', 'apis',
] as const
const REVIEW_SKILLS = ['code-review', 'review'] as const
const REVIEW_CONTEXT =
  'For .NET files in this review, also check the changed lines against the forge:cq-dotnet ' +
  "skill's references, in its review mode: one row per broken rule with file:line, rule and fix."

interface Route {
  readonly patterns: readonly string[]
  readonly references: readonly string[]
}

const ROUTES: readonly Route[] = [
  { patterns: ['*/test/*.cs', '*/tests/*.cs', '*Tests*/*.cs'], references: [...CSHARP_REFERENCES, 'tests'] },
  { patterns: ['*.cs'], references: CSHARP_REFERENCES },
  {
    patterns: ['*.csproj', '*.props', '*.targets', '*.sln', '*.slnx', '*/.editorconfig', '*/global.json'],
    references: ['build'],
  },
]

export interface HookEvent {
  readonly session_id?: string
  readonly tool_name?: string
  readonly tool_input?: { readonly file_path?: string; readonly skill?: string }
}

function matchesPattern(path: string, pattern: string): boolean {
  const [first = '', ...rest] = pattern.split('*')
  const last = rest.pop()
  if (last === undefined) {
    return path === first
  }
  if (!path.startsWith(first) || path.length < first.length + last.length || !path.endsWith(last)) {
    return false
  }
  let position = first.length
  const limit = path.length - last.length
  for (const middle of rest) {
    const found = path.indexOf(middle, position)
    if (found === -1 || found + middle.length > limit) {
      return false
    }
    position = found + middle.length
  }
  return true
}

export function referencesFor(path: string): readonly string[] {
  const route = ROUTES.find(({ patterns }) => patterns.some((pattern) => matchesPattern(path, pattern)))
  return route?.references ?? []
}

export function seenPath(sessionId: string): string {
  return join(tmpdir(), `forge-${sessionId}.json`)
}

function unseen(sessionId: string, references: readonly string[]): string[] {
  const path = seenPath(sessionId)
  const seen = new Set<string>(existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as string[]) : [])
  const fresh = references.filter((reference) => !seen.has(reference))
  writeFileSync(path, JSON.stringify([...new Set([...seen, ...fresh])].sort()))
  return fresh
}

export function routeContext(hookEvent: HookEvent): string | undefined {
  const toolInput = hookEvent.tool_input ?? {}
  if (hookEvent.tool_name === 'Skill') {
    const skillName = (toolInput.skill ?? '').split(':').at(-1) ?? ''
    return (REVIEW_SKILLS as readonly string[]).includes(skillName) ? REVIEW_CONTEXT : undefined
  }
  const path = toolInput.file_path ?? ''
  const fresh = unseen(hookEvent.session_id ?? 'unknown', referencesFor(path))
  if (fresh.length === 0) {
    return undefined
  }
  const rules = fresh.map((reference) => readFileSync(join(REFERENCES_DIRECTORY, `${reference}.md`), 'utf8')).join('\n\n')
  return `code-quality rules for ${basename(path)}. Follow them in this edit and every later one:\n\n${rules}`
}

if (import.meta.main) {
  const additionalContext = routeContext(JSON.parse(await Bun.stdin.text()) as HookEvent)
  if (additionalContext) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext } }))
  }
}
