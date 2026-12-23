import type { Commit, CommitResult, NewLink } from '@imhalawa/forge-sdk/core-types'
import { CommandStore } from './command-store'
import { DocumentStore } from './document-store'
import { EventStore } from './event-store'
import { LinkStore } from './link-store'
import { PluginStore } from './plugin-store'
import { openDatabase } from './tables'

export const LINK_ADDED = 'link-added'
export const LINK_REMOVED = 'link-removed'
const KEEP_MILLISECONDS = 30 * 24 * 60 * 60 * 1000

export class Store {
  private readonly database
  readonly links: LinkStore
  readonly events: EventStore
  readonly documents: DocumentStore
  readonly commands: CommandStore
  readonly plugins: PluginStore

  constructor(folder: string) {
    this.database = openDatabase(folder)
    this.links = new LinkStore(this.database)
    this.events = new EventStore(this.database)
    this.documents = new DocumentStore(this.database)
    this.commands = new CommandStore(this.database)
    this.plugins = new PluginStore(this.database)
  }

  commit(by: string, commit: Commit): CommitResult {
    const saveAll = this.database.transaction(() => this.save(by, commit))
    return saveAll.immediate()
  }

  forgetPlugin(id: string): void {
    const forget = this.database.transaction(() => {
      this.documents.removeAllOf(id)
      this.links.removeAllBy(id)
      this.events.removeMark(id)
    })
    forget()
  }

  forgetOld(): void {
    const before = Date.now() - KEEP_MILLISECONDS
    this.events.forgetOld(before)
    this.commands.forgetOld(before)
  }

  close(): void {
    this.database.close()
  }

  private save(by: string, { writes = [], links = [], unlinks = [], events = [] }: Commit): CommitResult {
    const versions = writes.map(write => this.documents.write(by, write))
    const removed = unlinks.filter(link => this.links.remove(by, link))
    const added = links.filter(link => this.links.add(by, link))

    const eventIds = [
      ...removed.map(link => this.addLinkEvent(by, LINK_REMOVED, link)),
      ...added.map(link => this.addLinkEvent(by, LINK_ADDED, link)),
      ...events.map(event => this.events.add(by, event)),
    ]
    return { versions, eventIds }
  }

  private addLinkEvent(by: string, name: string, { from, name: linkName, to }: NewLink): number {
    return this.events.add(by, { name, address: from, data: { from, name: linkName, to } })
  }
}
