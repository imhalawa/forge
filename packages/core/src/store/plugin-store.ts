import type { Database } from 'bun:sqlite'

export type InstalledPlugin = {
  id: string
  version: string
  folder: string
  isOn: boolean
  problem?: string
}

type PluginRow = { id: string; version: string; folder: string; is_on: number; problem: string | null }

const toInstalled = ({ is_on, problem, ...row }: PluginRow): InstalledPlugin => ({
  ...row,
  isOn: is_on === 1,
  problem: problem ?? undefined,
})

export class PluginStore {
  constructor(private readonly database: Database) {}

  all(): InstalledPlugin[] {
    return this.database.query<PluginRow, []>('select * from plugins order by id').all().map(toInstalled)
  }

  get(id: string): InstalledPlugin | undefined {
    const row = this.database.query<PluginRow, [string]>('select * from plugins where id = ?').get(id)
    return row ? toInstalled(row) : undefined
  }

  save({ id, version, folder, isOn, problem }: InstalledPlugin): void {
    const save = 'insert or replace into plugins values (?, ?, ?, ?, ?)'
    this.database.run(save, [id, version, folder, Number(isOn), problem ?? null])
  }

  remove(id: string): void {
    this.database.run('delete from plugins where id = ?', [id])
  }
}
