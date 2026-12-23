const AT_ONCE = 8

export const inBatches = async <Item, Output>(
  items: readonly Item[],
  work: (item: Item) => Promise<Output>,
): Promise<Output[]> => {
  const outputs: Output[] = []
  for (let start = 0; start < items.length; start += AT_ONCE) {
    const batch = items.slice(start, start + AT_ONCE)
    const finished = await Promise.all(batch.map(work))
    outputs.push(...finished)
  }
  return outputs
}
