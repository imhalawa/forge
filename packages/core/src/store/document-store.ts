import type { Database } from 'bun:sqlite'

import type { StoredDocument, Write } from '@imhalawa/forge-sdk/core-types'
import { Problem } from '@imhalawa/forge-sdk/problem'

type DocumentRow = { key: string; version: number; value: string }

const toDocument = (row: DocumentRow): StoredDocument => ({ ...row, value: JSON.parse(row.value) })

export class DocumentStore {
  constructor(private readonly database: Database) {}

  get(plugin: string, collection: string, key: string): StoredDocument | undefined {
    const select = 'select key, version, value from documents where plugin = ? and collection = ? and key = ?'
    const row = this.database.query<DocumentRow, [string, string, string]>(select).get(plugin, collection, key)
    return row ? toDocument(row) : undefined
  }

  list(plugin: string, collection: string, prefix = ''): StoredDocument[] {
    const select = 'select key, version, value from documents where plugin = ? and collection = ? order by key'
    const rows = this.database.query<DocumentRow, [string, string]>(select).all(plugin, collection)
    return rows.filter(row => row.key.startsWith(prefix)).map(toDocument)
  }

  write(plugin: string, { collection, key, value, isDelete, expects }: Write): number {
    if (!collection || !key) throw new Problem('invalid-input', 'A write needs a collection and a key.')

    const version = this.get(plugin, collection, key)?.version ?? 0
    if (expects !== undefined && expects !== version) {
      throw new Problem('changed', `${collection}/${key} changed after you read it. Read it again.`)
    }
    if (isDelete) return this.delete(plugin, collection, key)
    if (value === undefined) throw new Problem('invalid-input', `${collection}/${key} has no value.`)

    const nextVersion = version + 1
    const save = 'insert or replace into documents values (?, ?, ?, ?, ?)'
    this.database.run(save, [plugin, collection, key, nextVersion, JSON.stringify(value)])
    return nextVersion
  }

  removeAllOf(plugin: string): void {
    this.database.run('delete from documents where plugin = ?', [plugin])
  }

  private delete(plugin: string, collection: string, key: string): number {
    const remove = 'delete from documents where plugin = ? and collection = ? and key = ?'
    this.database.run(remove, [plugin, collection, key])
    return 0
  }
}
