import { SAFE_HEADERS } from './responses'

type Listener = ReadableStreamDefaultController<Uint8Array>

export const eventStream = () => {
  const listeners = new Set<Listener>()
  const encoder = new TextEncoder()

  const open = (): Response => {
    let own: Listener
    const stream = new ReadableStream<Uint8Array>({
      start: listener => {
        own = listener
        listeners.add(own)
        own.enqueue(encoder.encode(': open\n\n'))
      },
      cancel: () => {
        listeners.delete(own)
      },
    })
    return new Response(stream, { headers: { ...SAFE_HEADERS, 'content-type': 'text/event-stream' } })
  }

  const tell = (name: string, address?: string): void => {
    const message = encoder.encode(`data: ${JSON.stringify({ name, address })}\n\n`)
    for (const listener of listeners) listener.enqueue(message)
  }

  return { open, tell }
}
