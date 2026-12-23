import type { Database } from 'bun:sqlite'

import type { Answered } from '@imhalawa/forge-sdk/core-types'

type ActionState = 'running' | 'done' | 'unknown'
type ActionRow = { asked: string; state: ActionState; outcome: string | null }

export type StoredAction = { asked: string; state: ActionState; outcome?: Answered }

export class ActionStore {
  constructor(private readonly database: Database) {
    database.run("update actions set state = 'unknown' where state = 'running'")
  }

  get(id: string): StoredAction | undefined {
    const select = 'select asked, state, outcome from actions where id = ?'
    const row = this.database.query<ActionRow, [string]>(select).get(id)
    if (!row) return undefined

    const outcome = row.outcome ? (JSON.parse(row.outcome) as Answered) : undefined
    return { asked: row.asked, state: row.state, outcome }
  }

  begin(id: string, asked: string): void {
    const insert = "insert into actions values (?, ?, 'running', null, ?)"
    this.database.run(insert, [id, asked, Date.now()])
  }

  finish(id: string, outcome: Answered): void {
    const update = "update actions set state = 'done', outcome = ? where id = ?"
    this.database.run(update, [JSON.stringify(outcome), id])
  }

  loseTrackOf(id: string): void {
    this.database.run("update actions set state = 'unknown' where id = ?", [id])
  }
}
