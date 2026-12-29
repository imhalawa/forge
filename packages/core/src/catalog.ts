import { Problem } from '@imhalawa/forge-sdk/problem'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { check } from './schema-checks'
import { VIEW_UPDATED } from '@imhalawa/forge-sdk/version'

type Definitions = Map<string, Definition>

export class Catalog {
  private readonly byPlugin = new Map<string, Definitions>()

  add(plugin: string, definitions: Definition[]): void {
    for (const definition of definitions) this.checkSameKind(plugin, definition)

    const byName = new Map(definitions.map(definition => [definition.name, definition]))
    this.byPlugin.set(plugin, byName)
  }

  remove(plugin: string): void {
    this.byPlugin.delete(plugin)
  }

  of(plugin: string, name: string): Definition | undefined {
    return this.byPlugin.get(plugin)?.get(name)
  }

  find(name: string): Definition | undefined {
    const plugin = [...this.byPlugin.keys()].find(id => this.of(id, name))
    return plugin === undefined ? undefined : this.of(plugin, name)
  }

  all(): (Definition & { plugin: string })[] {
    const plugins = [...this.byPlugin.entries()]
    const all = plugins.flatMap(([plugin, byName]) => [...byName.values()].map(found => ({ ...found, plugin })))
    return all.sort((left, right) => left.name.localeCompare(right.name))
  }

  checkedEvent(sender: string, name: string, data: unknown): Record<string, unknown> {
    const definition = this.of(sender, name) ?? (name === VIEW_UPDATED ? undefined : this.find(name))
    if (!definition && name === VIEW_UPDATED) return {}
    const fix = `Add src/events/${name}.ts to the plugin that publishes it.`
    if (definition?.kind !== 'event') throw new Problem('invalid-input', `No plugin declares the event ${name}. ${fix}`)
    return checkedAgainst(definition.output, data, 'invalid-input', name) as Record<string, unknown>
  }

  private checkSameKind(plugin: string, { name, kind }: Definition): void {
    for (const [other, byName] of this.byPlugin) {
      const known = byName.get(name)
      if (other === plugin || !known || known.kind === kind) continue
      throw new Problem('invalid-plugin', `${name} is a ${kind} in ${plugin} and a ${known.kind} in ${other}.`)
    }
  }
}

export const checkedAgainst = (schema: Schema | undefined, given: unknown, code: string, what: string): unknown => {
  const { value, problems } = check(given, schema)
  if (problems.length > 0) throw new Problem(code, `${what}: ${problems.join(', ')}`)
  return value
}
