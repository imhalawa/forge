import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, rmSync } from 'node:fs'
import { routeContext, seenPath } from '../../src/scripts/route'

let sessionId = ''
let counter = 0

beforeEach(() => {
  counter += 1
  sessionId = `test-${process.pid}-${counter}`
})

afterEach(() => {
  if (existsSync(seenPath(sessionId))) {
    rmSync(seenPath(sessionId))
  }
})

function edit(path: string): string | undefined {
  return routeContext({ session_id: sessionId, tool_name: 'Edit', tool_input: { file_path: path } })
}

function useSkill(skill: string): string | undefined {
  return routeContext({ session_id: sessionId, tool_name: 'Skill', tool_input: { skill } })
}

describe('route', () => {
  test('csharp file gets csharp references', () => {
    const text = edit('/repo/src/Payments/Refund.cs')
    expect(text).toContain('# Naming')
    expect(text).not.toContain('# Tests')
  })

  test('test file gets test references', () => {
    expect(edit('/repo/src/Payments.Tests/RefundTests.cs')).toContain('# Tests')
  })

  test('build file gets build only', () => {
    const text = edit('/repo/Directory.Packages.props')
    expect(text).toContain('# Build')
    expect(text).not.toContain('# Naming')
  })

  test('reference is injected once per session', () => {
    edit('/repo/src/A.cs')
    expect(edit('/repo/src/B.cs')).toBeUndefined()
  })

  test('test file after code file adds only tests', () => {
    edit('/repo/src/A.cs')
    const text = edit('/repo/tests/ATests.cs')
    expect(text).toContain('# Tests')
    expect(text).not.toContain('# Naming')
  })

  test('other files are ignored', () => {
    expect(edit('/repo/README.md')).toBeUndefined()
  })

  test('review skill gets review mode', () => {
    expect(useSkill('code-review')).toContain('review mode')
  })

  test('other skill is ignored', () => {
    expect(useSkill('forge:lanes')).toBeUndefined()
  })
})
