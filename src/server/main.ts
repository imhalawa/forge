import { serve, start } from './mcp'
import { connect, home } from './store'

async function* readLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let buffered = ''
  for await (const chunk of stream) {
    buffered += decoder.decode(chunk, { stream: true })
    const parts = buffered.split('\n')
    buffered = parts.pop() ?? ''
    yield* parts
  }
  if (buffered !== '') yield buffered
}

export async function main(): Promise<void> {
  const directory = home()
  const database = connect(directory)
  start(database, directory)
  await serve(database, readLines(Bun.stdin.stream()), (text) => process.stdout.write(text))
}

if (import.meta.main) await main()
