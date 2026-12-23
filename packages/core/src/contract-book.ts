import { Problem } from '../../sdk/src/problem'
import { check, type Schema } from './schema-checks'

export type Contract = {
  id: string
  kind: 'read' | 'action' | 'event'
  about: string
  input?: Schema
  output?: Schema
  timeoutSeconds?: number
}

type Copies = Map<string, Contract>

export class ContractBook {
  private readonly copiesByPlugin = new Map<string, Copies>()

  add(plugin: string, contracts: Contract[]): void {
    for (const contract of contracts) this.checkSame(plugin, contract)

    const copies = new Map(contracts.map(contract => [contract.id, contract]))
    this.copiesByPlugin.set(plugin, copies)
  }

  remove(plugin: string): void {
    this.copiesByPlugin.delete(plugin)
  }

  find(id: string): Contract | undefined {
    for (const copies of this.copiesByPlugin.values()) {
      const contract = copies.get(id)
      if (contract) return contract
    }
    return undefined
  }

  all(): Contract[] {
    const byId = new Map([...this.copiesByPlugin.values()].flatMap(copies => [...copies]))
    return [...byId.values()].sort((left, right) => left.id.localeCompare(right.id))
  }

  checkedEvent(name: string, data: unknown): Record<string, unknown> {
    const contract = this.find(name)
    if (contract?.kind !== 'event') throw new Problem('invalid-input', `No plugin knows the event ${name}.`)
    return checkedAgainst(contract.output, data, 'invalid-input', name) as Record<string, unknown>
  }

  private checkSame(plugin: string, contract: Contract): void {
    for (const [other, copies] of this.copiesByPlugin) {
      const known = copies.get(contract.id)
      if (other === plugin || !known || Bun.deepEquals(known, contract)) continue
      throw new Problem('invalid-plugin', `${plugin} and ${other} ship a different ${contract.id}.`)
    }
  }
}

export const checkedAgainst = (schema: Schema | undefined, given: unknown, code: string, what: string): unknown => {
  const { value, problems } = check(given, schema)
  if (problems.length > 0) throw new Problem(code, `${what}: ${problems.join(', ')}`)
  return value
}
