export class Turns {
  private position = 0

  constructor(private readonly size: number) {}

  next<Item>(items: Item[]): Item[] {
    if (this.position >= items.length) this.position = 0

    const group = items.slice(this.position, this.position + this.size)
    this.position += this.size
    return group
  }
}
