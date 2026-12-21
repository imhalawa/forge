import { describe, expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resumeLine, type Lane, type Registry } from '../../src/scripts/resume'

const SCRIPT = join(import.meta.dir, '..', '..', 'src', 'scripts', 'resume.ts')

function lane(id: string, pullRequest: string, state: string, extra: Partial<Lane> = {}): Lane {
  return { id, pr: pullRequest, state, branch: `PROJ-1-${id}`, ...extra }
}

const PLAN: Registry['plan'] = {
  parent: { title: 'Retire the old card readers' },
  prs: [
    { pr: 'S1·1', name: 'Remove the config' },
    { pr: 'S2·1' },
  ],
}
const UNDER_PLACE: Registry = {
  plan: PLAN,
  lanes: [lane('wt-1', 'S1·1', 'merged'), lane('wt-2', 'S2·1', 'building', { repo: '/r/app' })],
}
const FINISHED: Registry = { plan: PLAN, lanes: [lane('wt-1', 'S1·1', 'merged'), lane('wt-2', 'S2·1', 'merged')] }
const SHARED_PR: Registry = {
  plan: PLAN,
  lanes: [lane('wt-2', 'S2·1', 'merged', { repo: '/r/app' }), lane('wt-3', 'S2·1', 'building', { repo: '/r/app' })],
}
const NO_REPOS: Registry = { plan: PLAN, lanes: [lane('wt-1', 'S1·1', 'merged'), lane('wt-2', 'S2·1', 'building')] }

function entry(registry: Registry, modified = 1): { modified: number; registry: Registry } {
  return { modified, registry }
}

describe('resumeLine', () => {
  test('no registries gives no line', () => {
    expect(resumeLine({}, '/r', undefined)).toBeUndefined()
  })

  test('a finished run gives no line', () => {
    expect(resumeLine({ 'PROJ-1': entry(FINISHED) }, '/r/app', undefined)).toBeUndefined()
  })

  test('names the ticket, its title and only the lanes under the place', () => {
    const line = resumeLine({ 'PROJ-1': entry(UNDER_PLACE) }, '/r', undefined)
    expect(line).toContain('PROJ-1')
    expect(line).toContain('Retire the old card readers')
    expect(line).toContain('building')
    expect(line).not.toContain('Remove the config')
  })

  test('a run elsewhere gives no line', () => {
    expect(resumeLine({ 'PROJ-1': entry(NO_REPOS) }, '/elsewhere', undefined)).toBeUndefined()
  })

  test('a run whose lanes hold no path is not matched by place', () => {
    expect(resumeLine({ 'PROJ-1': entry(NO_REPOS) }, '/r', 'PROJ-1-other')).toContain('1 merged')
    expect(resumeLine({ 'PROJ-1': entry(NO_REPOS) }, '/r', 'PROJ-1-wt-2')).toContain("this session's lane wt-2")
  })

  test('counts other active runs touching the place', () => {
    const registries = { 'PROJ-1': entry(UNDER_PLACE, 2), 'PROJ-9': entry(UNDER_PLACE, 1) }
    expect(resumeLine(registries, '/r', undefined)).toContain('1 other active run')
  })

  test('the most recent run is named', () => {
    const registries = { 'PROJ-1': entry(UNDER_PLACE, 1), 'PROJ-9': entry(UNDER_PLACE, 2) }
    expect(resumeLine(registries, '/r', undefined)).toContain('PROJ-9')
  })

  test('lanes that share a pull request are told apart', () => {
    const line = resumeLine({ 'PROJ-1': entry(SHARED_PR) }, '/r', undefined)
    expect(line).toContain('wt-2')
    expect(line).toContain('wt-3')
  })

  test("the session's own lane is named when the branch matches", () => {
    const line = resumeLine({ 'PROJ-1': entry(SHARED_PR) }, '/r', 'PROJ-1-wt-3')
    expect(line).toContain("this session's lane wt-3")
    expect(line).not.toContain('wt-2')
  })

  test('the ticket in the branch picks the run before the place', () => {
    const registries = { 'PROJ-1': entry(UNDER_PLACE, 1), 'PROJ-9': entry(UNDER_PLACE, 2) }
    expect(resumeLine(registries, '/r', 'PROJ-1-something')).toContain('PROJ-1')
  })

  test('a non-string path does not break it', () => {
    const broken: Registry = { plan: PLAN, lanes: [lane('wt-2', 'S2·1', 'building', { repo: 5 })] }
    expect(resumeLine({ 'PROJ-1': entry(broken) }, '/r', undefined)).toBeUndefined()
  })
})

function runScript(stdin: string, files: Record<string, string> = {}): { stdout: string; exitCode: number | null } {
  const home = mkdtempSync(join(tmpdir(), 'forge-home-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(home, name), content)
    }
    const result = Bun.spawnSync(['bun', SCRIPT], {
      stdin: new TextEncoder().encode(stdin),
      env: { ...process.env, FORGE_REGISTRY_DIR: home },
    })
    return { stdout: result.stdout.toString(), exitCode: result.exitCode }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

describe('resume script', () => {
  test('prints the line as session start context', () => {
    const repo = mkdtempSync(join(tmpdir(), 'forge-repo-'))
    mkdirSync(repo, { recursive: true })
    try {
      const registry: Registry = { plan: PLAN, lanes: [lane('wt-2', 'S2·1', 'building', { repo })] }
      const result = runScript(JSON.stringify({ cwd: repo }), { 'PROJ-1.json': JSON.stringify(registry) })
      expect(result.exitCode).toBe(0)
      const output = JSON.parse(result.stdout).hookSpecificOutput
      expect(output.hookEventName).toBe('SessionStart')
      expect(output.additionalContext).toContain('PROJ-1')
    } finally {
      rmSync(repo, { recursive: true, force: true })
    }
  })

  test('prints nothing when no run matches or the input is bad', () => {
    const files = { 'PROJ-1.json': JSON.stringify(UNDER_PLACE) }
    expect(runScript(JSON.stringify({ cwd: '/nowhere' }), files).stdout).toBe('')
    expect(runScript('not json', files)).toEqual({ stdout: '', exitCode: 0 })
  })

  test('a corrupt registry file is skipped', () => {
    expect(runScript(JSON.stringify({ cwd: '/r' }), { 'PROJ-1.json': '{broken' })).toEqual({ stdout: '', exitCode: 0 })
  })
})
