import type { CoreEvent } from '@imhalawa/forge-sdk/core-types'
import type { EventStore } from './store/event-store'

type Subscription = { names: string[]; lastSentId: number }
type Send = (plugin: string, event: CoreEvent) => void

export class Subscriptions {
  private readonly byPlugin = new Map<string, Subscription>()

  constructor(
    private readonly events: EventStore,
    private readonly send: Send,
  ) {}

  add(plugin: string, names: string[]): void {
    const mark = this.events.mark(plugin) ?? this.events.lastId()
    this.events.setMark(plugin, mark)
    this.byPlugin.set(plugin, { names, lastSentId: mark })
    this.deliverTo(plugin)
  }

  remove(plugin: string): void {
    this.byPlugin.delete(plugin)
  }

  deliver(): void {
    for (const plugin of this.byPlugin.keys()) this.deliverTo(plugin)
  }

  private deliverTo(plugin: string): void {
    const subscription = this.byPlugin.get(plugin)
    if (!subscription) return

    let events = this.events.after(subscription.names, subscription.lastSentId)
    while (events.length > 0) {
      for (const event of events) {
        subscription.lastSentId = event.id
        this.send(plugin, event)
      }
      events = this.events.after(subscription.names, subscription.lastSentId)
    }
  }
}
