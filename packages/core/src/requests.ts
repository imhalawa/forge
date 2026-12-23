import type { Contract } from '@imhalawa/forge-sdk/contract'
import type { Answered, Request } from '@imhalawa/forge-sdk/core-types'
import { fromShape, Problem, toProblem } from '@imhalawa/forge-sdk/problem'
import { checkAddress, ownerOf } from './address'
import { checkedAgainst, type ContractBook } from './contract-book'
import type { PluginHost } from './plugins/plugin-host'
import type { ActionStore } from './store/action-store'

type Options = {
  plugins: PluginHost
  contracts: ContractBook
  actions: ActionStore
  chosenProvider: (contract: string) => string | undefined
}

type Question = {
  contract: Contract
  addresses: string[]
  input: unknown
  actionId?: string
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

    const [answered] = question.contract.kind === 'action' ? [await this.act(question)] : await this.askEach(question)
    if (answered?.problem) throw fromShape(answered.problem)
    return answered?.value
  }

  private toQuestion({ contract: id, address, addresses, input, actionId }: Request): Question {
    const contract = this.options.contracts.find(id)
    if (!contract) throw new Problem('no-answer', `No plugin offers ${id}.`)
    if (contract.kind === 'event') throw new Problem('invalid-input', `${id} is an event, it cannot be asked.`)
    if (contract.kind === 'action' && addresses) {
      throw new Problem('invalid-input', `${id} changes something, so it takes one address at a time.`)
    }

    const askedAddresses = addresses ?? (address === undefined ? [] : [address])
    if (askedAddresses.length > ADDRESS_LIMIT) {
      throw new Problem('invalid-input', `Ask for at most ${ADDRESS_LIMIT} addresses at once.`)
    }
    askedAddresses.forEach(checkAddress)

    const checkedInput = checkedAgainst(contract.input, input, 'invalid-input', id)
    return { contract, addresses: askedAddresses, input: checkedInput, actionId }
  }

  private async askEveryone(question: Question): Promise<Answered[]> {
    if (question.contract.kind !== 'read') throw new Problem('invalid-input', 'Only a read can be asked of everyone.')

    const providers = this.options.plugins.offering(question.contract.id)
    const answers = await Promise.all(providers.map(provider => this.ask(provider, question)))
    return answers.flat().filter(({ problem }) => problem?.code !== 'no-answer')
  }

  private async askEach(question: Question): Promise<Answered[]> {
    if (question.addresses.length === 0) return this.ask(this.providerOf(question.contract.id), question)

    const { found, unanswered } = this.groupByProvider(question)
    const groups = [...found.entries()]
    const answers = await Promise.all(
      groups.map(([provider, addresses]) => this.ask(provider, { ...question, addresses })),
    )

    const byAddress = new Map([...answers.flat(), ...unanswered].map(answered => [answered.address, answered]))
    return question.addresses.map(address => byAddress.get(address) ?? { address })
  }

  private groupByProvider({ contract, addresses }: Question) {
    const found = new Map<string, string[]>()
    const unanswered: Answered[] = []

    for (const address of new Set(addresses)) {
      try {
        const provider = this.providerOf(contract.id, address)
        found.set(provider, [...(found.get(provider) ?? []), address])
      } catch (error) {
        unanswered.push({ address, problem: toProblem(error).toShape() })
      }
    }
    return { found, unanswered }
  }

  private providerOf(contract: string, address?: string): string {
    const offering = this.options.plugins.offering(contract)
    if (address !== undefined) {
      const owner = ownerOf(address)
      const provider = offering.includes(owner) ? owner : this.options.plugins.answeringFor(contract, owner)
      if (provider) return provider
      throw new Problem('no-answer', `Nobody answers ${contract} for ${address}.`)
    }

    const chosen = this.options.chosenProvider(contract)
    if (chosen && offering.includes(chosen)) return chosen

    const [only, ...others] = offering
    if (!only) throw new Problem('no-answer', `No plugin offers ${contract}.`)
    if (others.length === 0) return only
    throw new Problem('choose-provider', `Choose who answers ${contract}: ${offering.join(', ')}.`)
  }

  private ask(provider: string, question: Question): Promise<Answered[]> {
    if (question.contract.kind === 'action') return this.send(provider, question)

    const key = JSON.stringify([provider, question.contract.id, question.addresses, question.input])
    const waiting = this.waitingReads.get(key)
    if (waiting) return waiting

    const answers = this.send(provider, question).finally(() => this.waitingReads.delete(key))
    this.waitingReads.set(key, answers)
    return answers
  }

  private async send(provider: string, { contract, addresses, input, actionId }: Question): Promise<Answered[]> {
    const askedAddresses = addresses.length > 0 ? addresses : [undefined]
    try {
      const parameters = { contract: contract.id, addresses, input, actionId }
      const timeoutSeconds = contract.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS
      const answers = await this.options.plugins.process(provider).call('answer', parameters, timeoutSeconds)
      const inOrder = Array.isArray(answers) ? (answers as Answered[]) : []
      return askedAddresses.map((address, index) => this.checked(contract, provider, address, inOrder[index]))
    } catch (error) {
      const problem = toProblem(error).toShape()
      return askedAddresses.map(address => ({ address, by: provider, problem }))
    }
  }

  private checked(contract: Contract, by: string, address?: string, answered: Answered = {}): Answered {
    if (answered.problem) return { address, by, problem: answered.problem }
    try {
      const value = checkedAgainst(contract.output, answered.value, 'invalid-answer', `${by} answering ${contract.id}`)
      return { address, by, value }
    } catch (error) {
      return { address, by, problem: toProblem(error).toShape() }
    }
  }

  private async act(question: Question): Promise<Answered> {
    const { contract, addresses, input, actionId } = question
    if (!actionId) throw new Problem('invalid-input', `${contract.id} changes something, so it needs an actionId.`)

    const asked = JSON.stringify([contract.id, addresses, input])
    const known = this.options.actions.get(actionId)
    if (known) return this.knownOutcome(known, asked)

    const provider = this.providerOf(contract.id, addresses[0])
    this.options.plugins.process(provider)
    this.options.actions.begin(actionId, asked)
    const [answered = {}] = await this.ask(provider, question)
    return this.finish(actionId, answered)
  }

  private knownOutcome(known: ReturnType<ActionStore['get']> & {}, asked: string): Answered {
    if (known.asked !== asked) throw new Problem('invalid-input', 'This actionId was used for something else.')
    if (known.outcome) return known.outcome
    if (known.state === 'running') throw new Problem('running', 'This is still being done.')
    throw this.lostOutcome()
  }

  private finish(actionId: string, answered: Answered): Answered {
    const isLost = ['timeout', 'unavailable'].includes(answered.problem?.code ?? '')
    if (!isLost) {
      this.options.actions.finish(actionId, answered)
      return answered
    }
    this.options.actions.loseTrackOf(actionId)
    throw this.lostOutcome()
  }

  private lostOutcome(): Problem {
    return new Problem('unknown-outcome', 'It stopped midway. Look at the real state before you try again.')
  }
}
