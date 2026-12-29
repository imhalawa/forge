import type { Database } from 'bun:sqlite'

import type { CoreEvent, NewEvent } from '@imhalawa/forge-sdk/core-types'
import { Problem } from '@imhalawa/forge-sdk/problem'
import { checkAddress } from '../address'

type EventRow = { id: number; name: string; address: string | null; data: string; made_by: string; at: number }
type IdRow = { id: number | null }

const PAGE_SIZE = 500

const toEvent = (row: EventRow): CoreEvent => ({
  id: row.id,
  name: row.name,
  address: row.address ?? undefined,
  data: JSON.parse(row.data),
  by: row.made_by,
  at: row.at,
})

export class EventStore {
  constructor(private readonly database: Database) {}

  add(by: string, { name, address, data = {} }: NewEvent): number {
    if (address !== undefined) checkAddress(address)

    const insert = 'insert into events (name, address, data, made_by, at) values (?, ?, ?, ?, ?)'
    const text = JSON.stringify(data)
    const { lastInsertRowid } = this.database.run(insert, [name, address ?? null, text, by, Date.now()])
    return Number(lastInsertRowid)
  }

  after(names: string[], eventId: number): CoreEvent[] {
    if (names.length === 0) return []

    const places = names.map(() => '?').join(', ')
    const select = `select * from events where id > ? and name in (${places}) order by id limit ${PAGE_SIZE}`
    return this.database.query<EventRow, (string | number)[]>(select).all(eventId, ...names).map(toEvent)
  }

  notices(names: string[], limit: number): CoreEvent[] {
    if (names.length === 0) return []

    const places = names.map(() => '?').join(', ')
    const select = `
      select * from events
      where name in (${places}) and coalesce(json_extract(data, '$.text'), '') <> ''
        and exists (select 1 from json_each(events.data, '$.show') where value in ('news', 'toast'))
      order by id desc limit ?
    `
    return this.database.query<EventRow, (string | number)[]>(select).all(...names, limit).map(toEvent)
  }

  checkStillKept(eventId: number): void {
    const oldest = this.database.query<IdRow, []>('select min(id) as id from events').get()?.id ?? 0
    if (eventId === 0 || eventId >= oldest - 1) return
    throw new Problem('too-old', 'Events this old are deleted. Reload all data.')
  }

  lastId(): number {
    return this.database.query<IdRow, []>('select max(id) as id from events').get()?.id ?? 0
  }

  mark(plugin: string): number | undefined {
    const select = 'select event_id as id from event_marks where plugin = ?'
    return this.database.query<IdRow, [string]>(select).get(plugin)?.id ?? undefined
  }

  setMark(plugin: string, eventId: number): void {
    const save = `
      insert into event_marks values (?, ?)
      on conflict (plugin) do update set event_id = max(event_id, excluded.event_id)
    `
    this.database.run(save, [plugin, eventId])
  }

  removeMark(plugin: string): void {
    this.database.run('delete from event_marks where plugin = ?', [plugin])
  }

  forgetOld(before: number): void {
    this.database.run('delete from events where at < ? and id < (select max(id) from events)', [before])
  }
}
