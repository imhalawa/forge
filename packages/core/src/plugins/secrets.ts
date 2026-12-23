import { existsSync, readFileSync } from 'node:fs'

import { isFields } from '../schema-checks'

export class Secrets {
  constructor(private readonly sources: string[]) {}

  find(place: unknown): string | undefined {
    if (!isFields(place) || typeof place.env !== 'string') return undefined
    return process.env[place.env] || this.findInSources(place.env)
  }

  private findInSources(name: string): string | undefined {
    for (const path of this.sources) {
      const value = this.readEnvironment(path)[name]
      if (typeof value === 'string' && value) return value
    }
    return undefined
  }

  private readEnvironment(path: string): Record<string, unknown> {
    if (!existsSync(path)) return {}
    try {
      const content: unknown = JSON.parse(readFileSync(path, 'utf8'))
      return isFields(content) && isFields(content.env) ? content.env : {}
    } catch {
      return {}
    }
  }
}
