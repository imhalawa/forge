import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { missingParentKey, parentKey } from '../../src/scripts/keys'

const SCRIPT = join(import.meta.dir, '..', '..', 'src', 'scripts', 'keys.ts')

function checkWithStdin(text: string): { stdout: string; exitCode: number | null } {
  const result = Bun.spawnSync(['bun', SCRIPT, 'check', 'PROJ-123'], { stdin: new TextEncoder().encode(text) })
  return { stdout: result.stdout.toString(), exitCode: result.exitCode }
}

describe('keys', () => {
  test('key from plain branch', () => {
    expect(parentKey('PROJ-123-retry-policy')).toBe('PROJ-123')
  })

  test('key after prefix', () => {
    expect(parentKey('feature/PROJ-123-x')).toBe('PROJ-123')
  })

  test('no key', () => {
    for (const branch of ['main', 'proj-123-x', 'PROJ-x', '123-x']) {
      expect(parentKey(branch)).toBeUndefined()
    }
  })

  test('subjects need parent key', () => {
    const subjects = ['PROJ-123 Add backoff', 'PROJ-123: Cap retries', 'PROJ-124 Alert', 'Fix typo']
    expect(missingParentKey(subjects, 'PROJ-123')).toEqual(['PROJ-124 Alert', 'Fix typo'])
  })

  test('key is not a prefix match', () => {
    expect(missingParentKey(['PROJ-1234 x'], 'PROJ-123')).toEqual(['PROJ-1234 x'])
  })

  test('check reads subjects from stdin', () => {
    expect(checkWithStdin('PROJ-123 Add retry\nPROJ-124 Alert\n')).toEqual({ stdout: 'PROJ-124 Alert\n', exitCode: 1 })
  })

  test('check stdin all good', () => {
    expect(checkWithStdin('PROJ-123 Add retry\n\nPROJ-123: Cap retries\n')).toEqual({ stdout: '', exitCode: 0 })
  })

  test('branch command prints the key', () => {
    const result = Bun.spawnSync(['bun', SCRIPT, 'branch', 'feature/PROJ-123-x'])
    expect(result.stdout.toString()).toBe('PROJ-123\n')
    expect(result.exitCode).toBe(0)
  })
})
