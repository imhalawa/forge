import type { Subprocess } from 'bun'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { dirname } from 'node:path'

import { logProblem } from '@imhalawa/forge-sdk/log'
import { readLines } from '@imhalawa/forge-sdk/read-lines'
import { afterCrash, STOP_SECONDS } from './plugins/plugin-process'

type Options = {
  folder: string
  port: number
  dataFolder: string
  logPath: string
  environment: Record<string, string>
}

type WebProgram = Subprocess<'pipe', 'pipe', number>

export class WebProcess {
  private program?: WebProgram
  private url?: string
  private crashes: number[] = []
  private timer?: Timer
  readonly pageKey = crypto.randomUUID()

  constructor(private readonly options: Options) {}

  start(): void {
    const { folder, port, dataFolder, logPath, environment } = this.options
    const command = ['bun', 'main.js', String(port), dataFolder]
    mkdirSync(dirname(logPath), { recursive: true })
    const log = openSync(logPath, 'a')

    try {
      const program = Bun.spawn(command, { cwd: folder, env: environment, stdin: 'pipe', stdout: 'pipe', stderr: log })
      this.program = program
      program.stdin.write(`${this.pageKey}\n`)
      program.stdin.flush()
      void this.listen(program)
    } catch (error) {
      this.crashed(`could not start: ${error}`)
    } finally {
      closeSync(log)
    }
  }

  link(about?: string): string | undefined {
    if (!this.url || !about) return this.url
    const url = new URL(this.url)
    const fragment = new URLSearchParams(url.hash.slice(1))
    fragment.set('about', about)
    url.hash = fragment.toString()
    return url.href
  }

  async stop(): Promise<void> {
    const { program } = this
    clearTimeout(this.timer)
    this.program = undefined
    this.url = undefined
    if (!program) return

    program.stdin.end()
    const kill = setTimeout(() => program.kill('SIGKILL'), STOP_SECONDS * 1000)
    await program.exited
    clearTimeout(kill)
  }

  private async listen(program: WebProgram): Promise<void> {
    for await (const line of readLines(program.stdout)) {
      if (this.program === program) this.url ??= line
    }
    const exitCode = await program.exited
    if (this.program !== program) return

    this.program = undefined
    this.url = undefined
    this.crashed(`exited unexpectedly with code ${exitCode}`)
  }

  private crashed(problem: string): void {
    const { crashes, waitSeconds } = afterCrash(this.crashes)
    this.crashes = crashes
    logProblem(new Error(`The web server ${problem}.`))
    if (waitSeconds !== undefined) this.timer = setTimeout(() => this.start(), waitSeconds * 1000)
  }
}
