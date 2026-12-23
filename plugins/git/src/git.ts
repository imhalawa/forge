import { Problem } from '../../../packages/sdk/src'

const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

export type GitRun = {
  exitCode: number
  stdout: string
  stderr: string
}

export const run = async (command: string[], environment: Record<string, string> = {}): Promise<GitRun> => {
  const env = {
    ...process.env,
    PATH: `${TOOL_PATH}:${process.env.PATH ?? ''}`,
    GIT_TERMINAL_PROMPT: '0',
    ...environment,
  }
  const child = Bun.spawn(command, { env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  const exitCode = await child.exited
  return { exitCode, stdout, stderr }
}

export const tryGit = (folder: string, args: string[], environment?: Record<string, string>): Promise<GitRun> =>
  run(['git', '--no-optional-locks', '-C', folder, ...args], environment)

export const complaintOf = ({ stderr, stdout }: GitRun): string => {
  const text = stderr.trim() || stdout.trim()
  return text.split('\n')[0] ?? ''
}

export const git = async (folder: string, args: string[], environment?: Record<string, string>): Promise<string> => {
  const result = await tryGit(folder, args, environment)
  if (result.exitCode === 0) return result.stdout

  const complaint = complaintOf(result) || `git ${args[0]} failed`
  throw new Problem('refused', complaint)
}

export const gitLine = async (folder: string, args: string[]): Promise<string> => {
  const output = await git(folder, args)
  return output.trim()
}

export const nulList = (output: string): string[] => output.split('\0').filter(Boolean)
