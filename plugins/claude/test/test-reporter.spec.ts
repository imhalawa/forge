import { describe, expect, test } from 'bun:test'

import { withReporters } from '../session/src/domain/test-reporter'

describe('test reporter', () => {
  test('each test command writes into the folder', () => {
    const command = withReporters('cd acme-api && bun test', '/tmp/run')

    expect(command).toBe("cd acme-api && bun test --reporter=junit --reporter-outfile='/tmp/run/0.xml'")
  })

  test('a command with its own reporter is left as it is', () => {
    expect(withReporters('bun test --reporter=junit', '/tmp/run')).toBeUndefined()
    expect(withReporters('echo latest', '/tmp/run')).toBeUndefined()
  })
})
