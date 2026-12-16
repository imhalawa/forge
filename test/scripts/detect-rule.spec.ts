import { describe, expect, test } from 'bun:test'
import { detectRuleOutput } from '../../src/scripts/detect-rule'

function contextFor(prompt: string): string | undefined {
  const output = detectRuleOutput({ prompt })
  return output ? JSON.parse(output).hookSpecificOutput.additionalContext : undefined
}

describe('detectRule', () => {
  test('rule-shaped prompt points at capture-rule', () => {
    expect(contextFor('From now on, seal every class')).toContain('forge:capture-rule')
  })

  test('correction points at capture-rule', () => {
    expect(contextFor('Use records instead of classes for payloads')).toContain('forge:capture-rule')
  })

  test('plain request adds nothing', () => {
    expect(contextFor('Fix the failing build')).toBeUndefined()
  })

  test('slash command adds nothing', () => {
    expect(contextFor('/code-review always')).toBeUndefined()
  })
})
