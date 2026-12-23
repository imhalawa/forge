import { readFileSync } from 'node:fs'

import { coreCalls } from './core-calls'
import type { Answered, CoreEvent, Request } from './core-types'
import { inBatches } from './in-batches'
import { logProblem, runSafely } from './log'
import type { Parameters } from './message'
import { createPeer, type Peer } from './peer'
import type { Answer, Job, Listener, PluginContext } from './plugin-types'
import { Problem, toProblem } from './problem'
import { readLines } from './read-lines'

export const PROTOCOL = 1

type RepeatedJob<Settings> = {
  seconds: number
  job: Job<Settings>
}

type Introduction = {
  id: string
  version: string
}

const readIntroduction = (): Introduction => {
  const text = readFileSync('manifest.json', 'utf8')
  const { id, version } = JSON.parse(text) as Introduction
  return { id, version }
}

export class Plugin<Settings = Record<string, unknown>> {
  private readonly answers = new Map<string, Answer<Settings>>()
  private readonly listeners = new Map<string, Listener<Settings>>()
  private readonly firstJobs: Job<Settings>[] = []
  private readonly lastJobs: Job<Settings>[] = []
  private readonly repeatedJobs: RepeatedJob<Settings>[] = []
  private readonly ready = Promise.withResolvers<void>()
  private heardEvents = Promise.resolve()
  private readonly introduction = readIntroduction()
  private context?: PluginContext<Settings>

  offer(contract: string, answer: Answer<Settings>): this {
    this.answers.set(contract, answer)
    return this
  }

  on(eventName: string, listener: Listener<Settings>): this {
    this.listeners.set(eventName, listener)
    return this
  }

  every(seconds: number, job: Job<Settings>): this {
    this.repeatedJobs.push({ seconds, job })
    return this
  }

  atStart(job: Job<Settings>): this {
    this.firstJobs.push(job)
    return this
  }

  atStop(job: Job<Settings>): this {
    this.lastJobs.push(job)
    return this
  }

  async start(): Promise<void> {
    const writeLine = (line: string) => process.stdout.write(`${line}\n`)
    const peer = createPeer(writeLine, (method, parameters) => this.handle(method, parameters))
    void this.listen(peer)

    await this.connect(peer)
    for (const job of this.firstJobs) await this.run(job)
    await this.subscribe()
    this.repeatedJobs.forEach(repeated => void this.repeat(repeated))
  }

  private async listen(peer: Peer): Promise<void> {
    for await (const line of readLines(Bun.stdin.stream())) peer.receive(line)
    process.exit(0)
  }

  private async connect(peer: Peer): Promise<void> {
    const introduction = { ...this.introduction, protocol: PROTOCOL }
    const welcome = await peer.call('connect', introduction)
    const { settings, dataFolder } = welcome as Pick<PluginContext<Settings>, 'settings' | 'dataFolder'>
    this.context = { core: coreCalls(peer.call), settings, dataFolder }
    this.ready.resolve()
  }

  private async subscribe(): Promise<void> {
    const names = [...this.listeners.keys()]
    if (names.length > 0) await this.connected().core.call('subscribe', { names })
  }

  private connected(): PluginContext<Settings> {
    if (!this.context) throw new Problem('unavailable', `${this.introduction.id} is not connected yet.`)
    return this.context
  }

  private async handle(method: string, parameters: Parameters): Promise<unknown> {
    await this.ready.promise

    switch (method) {
      case 'answer':
        return this.answer(parameters as Request)
      case 'event':
        return this.hear(parameters as CoreEvent)
      case 'settings-changed':
        this.connected().settings = parameters.settings as Settings
        return undefined
      case 'stop':
        return this.stop()
      default:
        return undefined
    }
  }

  private async answer({ contract, addresses = [], input, actionId }: Request): Promise<Answered[]> {
    const answer = this.answers.get(contract)
    if (!answer) throw new Problem('no-answer', `${this.introduction.id} does not answer ${contract}.`)

    const askedAddresses = addresses.length > 0 ? addresses : ['']
    return inBatches(askedAddresses, async address => {
      try {
        const value = await answer({ ...this.connected(), address, input: input ?? {}, actionId })
        if (value !== undefined) return { value }
        throw new Problem('no-answer', `${this.introduction.id} knows nothing about ${address || contract}.`)
      } catch (error) {
        if (!(error instanceof Problem)) logProblem(error)
        return { problem: toProblem(error).toShape() }
      }
    })
  }

  private hear(event: CoreEvent): void {
    const listener = this.listeners.get(event.name)
    this.heardEvents = this.heardEvents.then(async () => {
      const context = this.connected()
      await runSafely(() => listener?.(event, context))
      await runSafely(() => context.core.call('handled', { eventId: event.id }))
    })
  }

  private async stop(): Promise<void> {
    for (const job of this.lastJobs) await this.run(job)
    setTimeout(() => process.exit(0), 0)
  }

  private run(job: Job<Settings>): Promise<void> {
    return runSafely(() => job(this.connected()))
  }

  private async repeat({ seconds, job }: RepeatedJob<Settings>): Promise<void> {
    while (true) {
      await this.run(job)
      await Bun.sleep(seconds * 1000)
    }
  }
}
