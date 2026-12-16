const RULE_PATTERNS: readonly RegExp[] = [
  /\bfrom now on\b/u,
  /\bgoing forward\b/u,
  /\b(always|never)\b/u,
  /\bdon'?t (like|want|ever|use)\b/u,
  /\bi (prefer|hate|dislike)\b/u,
  /\b(add|make|save|capture|keep)\b.{0,20}\brules?\b/u,
  /\bstop (doing|using|adding|writing)\b/u,
  /\binstead of\b/u,
  /\bnot how\b/u,
]

const CAPTURE_RULE_CONTEXT =
  'forge: this prompt may state a code rule or a style correction for C#, tests, or build files. ' +
  'If it does, invoke the forge:capture-rule skill with it before anything else.'

interface HookEvent {
  readonly prompt?: string
}

export function isRuleShaped(prompt: string): boolean {
  const text = prompt.toLowerCase()
  return RULE_PATTERNS.some((pattern) => pattern.test(text))
}

export function detectRuleOutput(hookEvent: HookEvent): string | undefined {
  const prompt = hookEvent.prompt ?? ''
  if (prompt.trimStart().startsWith('/') || !isRuleShaped(prompt)) {
    return undefined
  }
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: CAPTURE_RULE_CONTEXT },
  })
}

if (import.meta.main) {
  const output = detectRuleOutput(JSON.parse(await Bun.stdin.text()) as HookEvent)
  if (output) {
    console.log(output)
  }
}
