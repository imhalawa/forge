import type { Database } from 'bun:sqlite'

import type { Answered } from '@imhalawa/forge-sdk/core-types'

type CommandState = 'running' | 'done' | 'unknown'
type CommandRow = { asked: string; state: CommandState; outcome: string | null }

export type StoredCommand = { asked: string; state: CommandState; outcome?: Answered }

export class CommandStore {
  constructor(private readonly database: Database) {
    database.run("update commands set state = 'unknown' where state = 'running'")
  }

  get(id: string): StoredCommand | undefined {
    const select = 'select asked, state, outcome from commands where id = ?'
    const row = this.database.query<CommandRow, [string]>(select).get(id)
    if (!row) return undefined

    const outcome = row.outcome ? (JSON.parse(row.outcome) as Answered) : undefined
    return { asked: row.asked, state: row.state, outcome }
  }

  begin(id: string, asked: string): void {
    const insert = "insert into commands values (?, ?, 'running', null, ?)"
    this.database.run(insert, [id, asked, Date.now()])
  }

  finish(id: string, outcome: Answered): void {
    const update = "update commands set state = 'done', outcome = ? where id = ?"
    this.database.run(update, [JSON.stringify(outcome), id])
  }

  forgetOld(before: number): void {
    this.database.run("delete from commands where at < ? and state <> 'running'", [before])
  }

  loseTrackOf(id: string): void {
    this.database.run("update commands set state = 'unknown' where id = ?", [id])
  }
}
