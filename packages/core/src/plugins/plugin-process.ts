import type { Subprocess } from 'bun'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { dirname } from 'node:path'

import type { Parameters } from '@imhalawa/forge-sdk/message'
import { createPeer, type Peer } from '@imhalawa/forge-sdk/peer'
import { Problem } from '@imhalawa/forge-sdk/problem'
import { readLines } from '@imhalawa/forge-sdk/read-lines'
import type { PluginPackage } from './manifest'

export type ProcessState = 'starting' | 'running' | 'restarting' | 'stopped' | 'failed'

type Options = {
  plugin: PluginPackage
  environment: Record<string, string>
  logPath: string
  handle: (method: string, parameters: Parameters) => Promise<unknown>
  changed: (state: ProcessState, problem?: string) => void
}

type PluginProgram = Subprocess<'pipe', 'pipe', number>

const START_COMMAND = ['bun', 'main.js']
const RESTART_SECONDS = [1, 5, 30, 120]
const CRASH_LIMIT = 5
const CRASH_WINDOW_MILLISECONDS = 10 * 60 * 1000
const CONNECT_SECONDS = 10
export const STOP_SECONDS = 5

export const afterCrash = (earlier: number[]) => {
  const now = Date.now()
  const crashes = [...earlier, now].filter(at => now - at < CRASH_WINDOW_MILLISECONDS)
  const isGivenUp = crashes.length >= CRASH_LIMIT
  return { crashes, waitSeconds: isGivenUp ? undefined : (RESTART_SECONDS[crashes.length - 1] ?? 0) }
}

export class PluginProcess {
  state: ProcessState = 'stopped'
  private program?: PluginProgram
  private peer?: Peer
  private crashes: number[] = []
  private timer?: Timer

  constructor(private readonly options: Options) {}

  start(): void {
    const { plugin, environment, logPath } = this.options
    this.change('starting')
    mkdirSync(dirname(logPath), { recursive: true })
    const log = openSync(logPath, 'a')

    try {
      const program = Bun.spawn(START_COMMAND, {
        cwd: plugin.folder,
        env: environment,
        stdin: 'pipe',
        stdout: 'pipe',
        stderr: log,
      })
      this.follow(program)
    } catch (error) {
      this.crashed(`could not start: ${error}`)
    } finally {
      closeSync(log)
    }
  }

  connected(): void {
    clearTimeout(this.timer)
    this.change('running')
  }

  call(method: string, parameters: Parameters, timeoutSeconds: number): Promise<unknown> {
    if (this.state !== 'running' || !this.peer) {
      const { name } = this.options.plugin.manifest
      throw new Problem('unavailable', `${name} is not running.`)
    }
    return this.peer.call(method, parameters, timeoutSeconds)
  }

  tell(method: string, parameters: Parameters): void {
    if (this.state === 'running') this.peer?.tell(method, parameters)
  }

  async stop(): Promise<void> {
    const { program, peer } = this
    clearTimeout(this.timer)
    this.program = undefined
    this.change('stopped')
    if (!program) return

    peer?.tell('stop', {})
    const kill = setTimeout(() => program.kill('SIGKILL'), STOP_SECONDS * 1000)
    await program.exited
    clearTimeout(kill)
  }

  private follow(program: PluginProgram): void {
    const writeLine = (line: string): void => {
      try {
        program.stdin.write(`${line}\n`)
        program.stdin.flush()
      } catch {
        program.kill('SIGKILL')
      }
    }
    const peer = createPeer(writeLine, this.options.handle)
    this.program = program
    this.peer = peer

    this.timer = setTimeout(() => program.kill('SIGKILL'), CONNECT_SECONDS * 1000)
    void this.listen(program, peer)
  }

  private async listen(program: PluginProgram, peer: Peer): Promise<void> {
    for await (const line of readLines(program.stdout)) peer.receive(line)

    const exitCode = await program.exited
    const { name } = this.options.plugin.manifest
    peer.close(new Problem('unavailable', `${name} stopped.`))
    if (this.program !== program) return

    this.program = undefined
    this.crashed(`exited unexpectedly with code ${exitCode}`)
  }

  private crashed(problem: string): void {
    clearTimeout(this.timer)
    const { crashes, waitSeconds } = afterCrash(this.crashes)
    this.crashes = crashes

    if (waitSeconds === undefined) {
      this.change('failed', problem)
      return
    }
    this.change('restarting', problem)
    this.timer = setTimeout(() => this.start(), waitSeconds * 1000)
  }

  private change(state: ProcessState, problem?: string): void {
    this.state = state
    this.options.changed(state, problem)
  }
}
