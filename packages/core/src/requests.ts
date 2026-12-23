import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Answered, Request } from '@imhalawa/forge-sdk/core-types'
import { fromShape, Problem, toProblem } from '@imhalawa/forge-sdk/problem'
import { checkAddress, ownerOf } from './address'
import { checkedAgainst, type Catalog } from './catalog'
import type { PluginHost } from './plugins/plugin-host'
import type { CommandStore } from './store/command-store'

type Options = {
  plugins: PluginHost
  catalog: Catalog
  commands: CommandStore
  chosenProvider: (name: string) => string | undefined
}

type Question = {
  definition: Definition
  addresses: string[]
  input: unknown
  commandId?: string
}

const ADDRESS_LIMIT = 200
const DEFAULT_TIMEOUT_SECONDS = 10

export class Requests {
  private readonly waitingReads = new Map<string, Promise<Answered[]>>()

  constructor(private readonly options: Options) {}

  async answer(request: Request): Promise<unknown> {
    const question = this.toQuestion(request)
    if (request.everyone) return this.askEveryone(question)
    if (request.addresses) return this.askEach(question)

    const isCommand = question.definition.kind === 'command'
    const [answered] = isCommand ? [await this.act(question)] : await this.askEach(question)
    if (answered?.problem) throw fromShape(answered.problem)
    return answered?.value
  }

  private toQuestion({ name, address, addresses, input, commandId }: Request): Question {
    const definition = this.options.catalog.find(name)
    if (!definition) throw new Problem('no-answer', `No plugin offers ${name}.`)
    if (definition.kind === 'event') throw new Problem('invalid-input', `${name} is an event, it cannot be asked.`)
    if (definition.kind === 'command' && addresses) {
      throw new Problem('invalid-input', `${name} changes something, so it takes one address at a time.`)
    }

    const askedAddresses = addresses ?? (address === undefined ? [] : [address])
    if (askedAddresses.length > ADDRESS_LIMIT) {
      throw new Problem('invalid-input', `Ask for at most ${ADDRESS_LIMIT} addresses at once.`)
    }
    askedAddresses.forEach(checkAddress)

    const checkedInput = checkedAgainst(definition.input, input, 'invalid-input', name)
    return { definition, addresses: askedAddresses, input: checkedInput, commandId }
  }

  private async askEveryone(question: Question): Promise<Answered[]> {
    const { name, kind } = question.definition
    if (kind !== 'query') throw new Problem('invalid-input', 'Only a query can be asked of everyone.')

    const providers = this.options.plugins.offering(name)
    const answers = await Promise.all(providers.map(provider => this.ask(provider, question)))
    return answers.flat().filter(({ problem }) => problem?.code !== 'no-answer')
  }

  private async askEach(question: Question): Promise<Answered[]> {
    if (question.addresses.length === 0) return this.ask(this.providerOf(question.definition.name), question)

    const { found, unanswered } = this.groupByProvider(question)
    const groups = [...found.entries()]
    const answers = await Promise.all(
      groups.map(([provider, addresses]) => this.ask(provider, { ...question, addresses })),
    )

    const byAddress = new Map([...answers.flat(), ...unanswered].map(answered => [answered.address, answered]))
    return question.addresses.map(address => byAddress.get(address) ?? { address })
  }

  private groupByProvider({ definition, addresses }: Question) {
    const found = new Map<string, string[]>()
    const unanswered: Answered[] = []

    for (const address of new Set(addresses)) {
      try {
        const provider = this.providerOf(definition.name, address)
        found.set(provider, [...(found.get(provider) ?? []), address])
      } catch (error) {
        unanswered.push({ address, problem: toProblem(error).toShape() })
      }
    }
    return { found, unanswered }
  }

  private providerOf(name: string, address?: string): string {
    const offering = this.options.plugins.offering(name)
    if (address !== undefined) {
      const owner = ownerOf(address)
      const provider = offering.includes(owner) ? owner : this.options.plugins.answeringFor(name, owner)
      if (provider) return provider
      throw new Problem('no-answer', `Nobody answers ${name} for ${address}.`)
    }

    const chosen = this.options.chosenProvider(name)
    if (chosen && offering.includes(chosen)) return chosen

    const [only, ...others] = offering
    if (!only) throw new Problem('no-answer', `No plugin offers ${name}.`)
    if (others.length === 0) return only
    throw new Problem('choose-provider', `Choose who answers ${name}: ${offering.join(', ')}.`)
  }

  private ask(provider: string, question: Question): Promise<Answered[]> {
    if (question.definition.kind === 'command') return this.send(provider, question)

    const key = JSON.stringify([provider, question.definition.name, question.addresses, question.input])
    const waiting = this.waitingReads.get(key)
    if (waiting) return waiting

    const answers = this.send(provider, question).finally(() => this.waitingReads.delete(key))
    this.waitingReads.set(key, answers)
    return answers
  }

  private async send(provider: string, { definition, addresses, input, commandId }: Question): Promise<Answered[]> {
    const askedAddresses = addresses.length > 0 ? addresses : [undefined]
    try {
      const parameters = { name: definition.name, addresses, input, commandId }
      const timeoutSeconds = definition.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS
      const answers = await this.options.plugins.process(provider).call('answer', parameters, timeoutSeconds)
      const inOrder = Array.isArray(answers) ? (answers as Answered[]) : []
      return askedAddresses.map((address, index) => this.checked(definition, provider, address, inOrder[index]))
    } catch (error) {
      const problem = toProblem(error).toShape()
      return askedAddresses.map(address => ({ address, by: provider, problem }))
    }
  }

  private checked(definition: Definition, by: string, address?: string, answered: Answered = {}): Answered {
    if (answered.problem) return { address, by, problem: answered.problem }
    try {
      const what = `${by} answering ${definition.name}`
      const value = checkedAgainst(definition.output, answered.value, 'invalid-answer', what)
      return { address, by, value }
    } catch (error) {
      return { address, by, problem: toProblem(error).toShape() }
    }
  }

  private async act(question: Question): Promise<Answered> {
    const { definition, addresses, input, commandId } = question
    const { name } = definition
    if (!commandId) throw new Problem('invalid-input', `${name} changes something, so it needs a commandId.`)

    const asked = JSON.stringify([name, addresses, input])
    const known = this.options.commands.get(commandId)
    if (known) return this.knownOutcome(known, asked)

    const provider = this.providerOf(name, addresses[0])
    this.options.plugins.process(provider)
    this.options.commands.begin(commandId, asked)
    const [answered = {}] = await this.ask(provider, question)
    return this.finish(commandId, answered)
  }

  private knownOutcome(known: ReturnType<CommandStore['get']> & {}, asked: string): Answered {
    if (known.asked !== asked) throw new Problem('invalid-input', 'This commandId was used for something else.')
    if (known.outcome) return known.outcome
    if (known.state === 'running') throw new Problem('running', 'This is still being done.')
    throw this.lostOutcome()
  }

  private finish(commandId: string, answered: Answered): Answered {
    const isLost = ['timeout', 'unavailable'].includes(answered.problem?.code ?? '')
    if (!isLost) {
      this.options.commands.finish(commandId, answered)
      return answered
    }
    this.options.commands.loseTrackOf(commandId)
    throw this.lostOutcome()
  }

  private lostOutcome(): Problem {
    return new Problem('unknown-outcome', 'It stopped midway. Look at the real state before you try again.')
  }
}
