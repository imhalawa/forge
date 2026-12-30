import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Answered, Request } from '@imhalawa/forge-sdk/core-types'
import { fromShape, Problem, toProblem } from '@imhalawa/forge-sdk/problem'
import { checkAddress, ownerOf } from './address'
import { addressesOrNone, checkedAnswer, failedFor } from './answers'
import { checkedAgainst, type Catalog } from './catalog'
import { ANY_OWNER, type PluginHost } from './plugins/plugin-host'
import type { CommandStore } from './store/command-store'
import { chooseProvider, ONLY_THE_PAGE, OTHER_REQUEST, STOPPED_MIDWAY } from './request-messages'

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
  provider?: string
}

const ADDRESS_LIMIT = 200
const DEFAULT_TIMEOUT_SECONDS = 10

export class Requests {
  private readonly waitingReads = new Map<string, Promise<Answered[]>>()

  constructor(private readonly options: Options) {}

  async answer(request: Request, isPage = false): Promise<unknown> {
    const question = this.toQuestion(request)
    if (request.everyone) return this.askEveryone(question)
    if (request.addresses) return this.askEach(question)

    const isCommand = question.definition.kind === 'command'
    const [answered] = isCommand ? [await this.act(question, isPage)] : await this.askEach(question)
    if (answered?.problem) throw fromShape(answered.problem)
    return answered?.value
  }

  private toQuestion({ name, address, addresses, input, commandId, provider }: Request): Question {
    const definition = this.options.catalog.find(name)
    if (!definition) throw new Problem('no-answer', `No running plugin offers ${name}.`)
    if (definition.kind === 'event') throw new Problem('invalid-input', `${name} is an event. You cannot request it.`)
    if (definition.kind === 'command' && addresses) {
      throw new Problem('invalid-input', `${name} is a command, so it takes one address at a time.`)
    }

    const askedAddresses = addresses ?? (address === undefined ? [] : [address])
    if (askedAddresses.length > ADDRESS_LIMIT) {
      throw new Problem('invalid-input', `Request at most ${ADDRESS_LIMIT} addresses at once.`)
    }
    askedAddresses.forEach(checkAddress)
    return { definition, addresses: askedAddresses, input, commandId, provider }
  }

  private async askEveryone(question: Question): Promise<Answered[]> {
    const { name, kind } = question.definition
    if (kind !== 'query') throw new Problem('invalid-input', 'Only a query can be sent to all plugins.')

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

  private namedProvider(name: string, provider: string, address?: string): string {
    const owners = address === undefined ? [provider] : [ownerOf(address), ANY_OWNER]
    const isAnswering = owners.some(owner => owner === provider || this.options.plugins.answers(provider, name, owner))
    if (isAnswering && this.options.plugins.offering(name).includes(provider)) return provider
    throw new Problem('no-answer', `${provider} does not answer ${name} for ${address}.`)
  }

  private providerOf(name: string, address?: string): string {
    const offering = this.options.plugins.offering(name)
    if (address !== undefined) {
      const owner = ownerOf(address)
      const provider = offering.includes(owner) ? owner : this.options.plugins.answeringFor(name, owner)
      if (provider) return provider
      throw new Problem('no-answer', `No plugin answers ${name} for ${address}.`)
    }

    const chosen = this.options.chosenProvider(name)
    if (chosen && offering.includes(chosen)) return chosen
    const [only, ...others] = offering
    if (!only) throw new Problem('no-answer', `No running plugin offers ${name}.`)
    if (others.length === 0) return only
    throw new Problem('choose-provider', chooseProvider(name, offering))
  }

  private asDescribedBy(provider: string, question: Question): Question {
    const { name } = question.definition
    const definition = this.options.catalog.of(provider, name) ?? question.definition
    const input = checkedAgainst(definition.input, question.input, 'invalid-input', name)
    return { ...question, definition, input }
  }

  private async ask(provider: string, question: Question): Promise<Answered[]> {
    try {
      return await this.askOnce(provider, this.asDescribedBy(provider, question))
    } catch (error) {
      return failedFor(provider, question.addresses, error)
    }
  }

  private askOnce(provider: string, question: Question): Promise<Answered[]> {
    const key = JSON.stringify([provider, question.definition.name, question.addresses, question.input])
    const waiting = this.waitingReads.get(key)
    if (waiting) return waiting

    const answers = this.send(provider, question).finally(() => this.waitingReads.delete(key))
    this.waitingReads.set(key, answers)
    return answers
  }

  private async send(provider: string, { definition, addresses, input, commandId }: Question): Promise<Answered[]> {
    try {
      const parameters = { name: definition.name, addresses, input, commandId }
      const timeoutSeconds = definition.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS
      const answers = await this.options.plugins.process(provider).call('answer', parameters, timeoutSeconds)
      const inOrder = Array.isArray(answers) ? (answers as Answered[]) : []
      const asked = addressesOrNone(addresses)
      return asked.map((address, index) => checkedAnswer(definition, provider, address, inOrder[index]))
    } catch (error) {
      return failedFor(provider, addresses, error)
    }
  }

  private async act(question: Question, isPage: boolean): Promise<Answered> {
    const { definition, addresses, input, commandId } = question
    const { name } = definition
    if (!commandId) throw new Problem('invalid-input', `${name} is a command, so it needs a commandId.`)

    const asked = JSON.stringify([name, addresses, input])
    const known = this.options.commands.get(commandId)
    if (known) return this.knownOutcome(known, asked)

    const provider = question.provider === undefined
      ? this.providerOf(name, addresses[0])
      : this.namedProvider(name, question.provider, addresses[0])
    this.options.plugins.process(provider)
    const described = this.asDescribedBy(provider, question)
    if (described.definition.pageOnly && !isPage) throw new Problem('refused', ONLY_THE_PAGE)
    this.options.commands.begin(commandId, asked)
    const [answered = {}] = await this.send(provider, described)
    return this.finish(commandId, answered)
  }

  private knownOutcome(known: ReturnType<CommandStore['get']> & {}, asked: string): Answered {
    if (known.asked !== asked) throw new Problem('invalid-input', OTHER_REQUEST)
    if (known.outcome) return known.outcome
    if (known.state === 'running') throw new Problem('running', 'This command is still running.')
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
    return new Problem('unknown-outcome', STOPPED_MIDWAY)
  }
}
