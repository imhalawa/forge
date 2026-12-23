import type { Database } from 'bun:sqlite'

import type { Link, LinkQuery, NewLink } from '@imhalawa/forge-sdk/core-types'
import { checkAddress, checkLinkName } from '../address'

type LinkRow = { source: string; name: string; target: string; made_by: string; at: number }
type Direction = { column: 'source' | 'target'; farEnd: 'from' | 'to' }

const DEPTH_LIMIT = 6
const DOWN: Direction = { column: 'source', farEnd: 'to' }
const UP: Direction = { column: 'target', farEnd: 'from' }

const toLink = (row: LinkRow): Link => ({
  from: row.source,
  name: row.name,
  to: row.target,
  by: row.made_by,
  at: row.at,
})

export class LinkStore {
  constructor(private readonly database: Database) {}

  add(by: string, link: NewLink): boolean {
    checkAddress(link.from)
    checkAddress(link.to)
    checkLinkName(link.name)

    const insert = 'insert or ignore into links values (?, ?, ?, ?, ?)'
    const { changes } = this.database.run(insert, [link.from, link.name, link.to, by, Date.now()])
    return changes > 0
  }

  remove(by: string, link: NewLink): boolean {
    const remove = 'delete from links where source = ? and name = ? and target = ? and made_by = ?'
    const { changes } = this.database.run(remove, [link.from, link.name, link.to, by])
    return changes > 0
  }

  removeAllBy(plugin: string): void {
    this.database.run('delete from links where made_by = ?', [plugin])
  }

  find({ from, to, names, depth = 1 }: LinkQuery): Link[] {
    const isWanted = (link: Link) => !names || names.includes(link.name)

    if (from !== undefined && to !== undefined) {
      return this.at(DOWN, from).filter(link => link.to === to && isWanted(link))
    }
    if (from !== undefined) return this.walk(DOWN, from, depth, isWanted)
    if (to !== undefined) return this.walk(UP, to, depth, isWanted)
    return this.all().filter(isWanted)
  }

  private walk(direction: Direction, start: string, depth: number, isWanted: (link: Link) => boolean): Link[] {
    const found: Link[] = []
    const seen = new Set([start])
    let addresses = [start]

    for (let step = 0; step < Math.min(depth, DEPTH_LIMIT); step += 1) {
      const links = addresses.flatMap(address => this.at(direction, address)).filter(isWanted)
      const reached = new Set(links.map(link => link[direction.farEnd]))
      found.push(...links)

      addresses = [...reached].filter(address => !seen.has(address))
      addresses.forEach(address => seen.add(address))
    }
    return found
  }

  private at({ column }: Direction, address: string): Link[] {
    const select = `select * from links where ${column} = ? order by at, target`
    return this.database.query<LinkRow, [string]>(select).all(address).map(toLink)
  }

  private all(): Link[] {
    return this.database.query<LinkRow, []>('select * from links order by at, target').all().map(toLink)
  }
}
