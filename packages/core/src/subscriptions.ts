import type { CoreEvent } from '@imhalawa/forge-sdk/core-types'
import { logProblem } from '@imhalawa/forge-sdk/log'
import type { EventStore } from './store/event-store'

type Subscription = { names: string[]; lastSentId: number }
type Send = (plugin: string, event: CoreEvent) => void
type Listener = (event: CoreEvent) => void
type Follower = Subscription & { listener: Listener }

export class Subscriptions {
  private readonly byPlugin = new Map<string, Subscription>()
  private readonly followers = new Set<Follower>()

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

  follow(names: string[], listener: Listener): () => void {
    const follower = { names, lastSentId: this.events.lastId(), listener }
    this.followers.add(follower)
    return () => {
      this.followers.delete(follower)
    }
  }

  deliver(): void {
    for (const plugin of this.byPlugin.keys()) this.deliverTo(plugin)
    for (const follower of this.followers) this.deliverToFollower(follower)
  }

  private deliverTo(plugin: string): void {
    const subscription = this.byPlugin.get(plugin)
    if (subscription) this.drain(subscription, event => this.send(plugin, event))
  }

  private deliverToFollower(follower: Follower): void {
    try {
      this.drain(follower, follower.listener)
    } catch (error) {
      this.followers.delete(follower)
      logProblem(error)
    }
  }

  private drain(subscription: Subscription, send: Listener): void {
    let events = this.events.after(subscription.names, subscription.lastSentId)
    while (events.length > 0) {
      for (const event of events) {
        subscription.lastSentId = event.id
        send(event)
      }
      events = this.events.after(subscription.names, subscription.lastSentId)
    }
  }
}
