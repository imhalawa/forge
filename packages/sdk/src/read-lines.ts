export async function* readLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let unfinished = ''

  for await (const chunk of stream) {
    const text = unfinished + decoder.decode(chunk, { stream: true })
    const lines = text.split('\n')
    unfinished = lines.pop() ?? ''
    yield* lines
  }

  if (unfinished !== '') yield unfinished
}
