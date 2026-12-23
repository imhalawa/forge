import { Problem } from '@imhalawa/forge-sdk/problem'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { check } from './schema-checks'

type Copies = Map<string, Definition>

export class Catalog {
  private readonly copiesByPlugin = new Map<string, Copies>()

  add(plugin: string, definitions: Definition[]): void {
    for (const definition of definitions) this.checkSame(plugin, definition)

    const copies = new Map(definitions.map(definition => [definition.name, definition]))
    this.copiesByPlugin.set(plugin, copies)
  }

  remove(plugin: string): void {
    this.copiesByPlugin.delete(plugin)
  }

  find(name: string): Definition | undefined {
    for (const copies of this.copiesByPlugin.values()) {
      const definition = copies.get(name)
      if (definition) return definition
    }
    return undefined
  }

  all(): Definition[] {
    const byName = new Map([...this.copiesByPlugin.values()].flatMap(copies => [...copies]))
    return [...byName.values()].sort((left, right) => left.name.localeCompare(right.name))
  }

  checkedEvent(name: string, data: unknown): Record<string, unknown> {
    const definition = this.find(name)
    if (definition?.kind !== 'event') throw new Problem('invalid-input', `No plugin knows the event ${name}.`)
    return checkedAgainst(definition.output, data, 'invalid-input', name) as Record<string, unknown>
  }

  private checkSame(plugin: string, definition: Definition): void {
    for (const [other, copies] of this.copiesByPlugin) {
      const known = copies.get(definition.name)
      if (other === plugin || !known || Bun.deepEquals(known, definition)) continue
      throw new Problem('invalid-plugin', `${plugin} and ${other} ship a different ${definition.name}.`)
    }
  }
}

export const checkedAgainst = (schema: Schema | undefined, given: unknown, code: string, what: string): unknown => {
  const { value, problems } = check(given, schema)
  if (problems.length > 0) throw new Problem(code, `${what}: ${problems.join(', ')}`)
  return value
}
