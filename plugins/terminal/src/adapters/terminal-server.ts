import { TERMINAL_PORTS } from '@imhalawa/forge-sdk/terminal-ports'
import type { ServerWebSocket, Subprocess } from 'bun'

export type Program = { command: string[]; folder?: string }

type Opening = { wanted: Program; running?: Subprocess }
type Said = { data?: string; cols?: number; rows?: number }

const HOST = '127.0.0.1'
const PAGE_ORIGIN = 'http://127.0.0.1:'
const TICKET_MILLISECONDS = 30_000
const LARGEST_SIDE = 1_000
const STARTING_SIZE = { cols: 80, rows: 24 }

const tickets = new Map<string, Program>()
const running = new Set<Subprocess>()

const isSide = (side: unknown): side is number =>
  Number.isInteger(side) && Number(side) > 0 && Number(side) <= LARGEST_SIDE

const start = (socket: ServerWebSocket<Opening>) => {
  const { command, folder } = socket.data.wanted
  const environment = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' }
  const program = Bun.spawn(command, {
    cwd: folder,
    env: environment,
    terminal: { ...STARTING_SIZE, data: (_terminal, chunk) => void socket.sendBinary(chunk) },
  })
  socket.data.running = program
  running.add(program)
  void program.exited.then(() => {
    running.delete(program)
    socket.close()
  })
}

const hear = (socket: ServerWebSocket<Opening>, message: string | Buffer) => {
  const { data, cols, rows } = JSON.parse(String(message)) as Said
  const terminal = socket.data.running?.terminal
  if (typeof data === 'string') terminal?.write(data)
  if (isSide(cols) && isSide(rows)) terminal?.resize(cols, rows)
}

const serveOn = (port: number) => Bun.serve<Opening>({
  hostname: HOST,
  port,
  fetch: (request, server) => {
    const ticket = new URL(request.url).searchParams.get('ticket') ?? ''
    const wanted = tickets.get(ticket)
    const isFromPage = request.headers.get('origin')?.startsWith(PAGE_ORIGIN) === true
    const isOwnHost = request.headers.get('host') === `${HOST}:${server.port}`
    if (!wanted || !isFromPage || !isOwnHost) return new Response('Not found', { status: 404 })
    tickets.delete(ticket)
    return server.upgrade(request, { data: { wanted } }) ? undefined : new Response('Not found', { status: 404 })
  },
  websocket: { open: start, message: hear, close: socket => socket.data.running?.kill() },
})

const NO_PORT = 'No port is free for the terminal. Stop another Forge and try again.'

const serve = () => {
  for (const port of TERMINAL_PORTS) {
    try {
      return serveOn(port)
    } catch {}
  }
  throw new Error(NO_PORT)
}

let server: ReturnType<typeof serve> | undefined

export const terminalUrl = (wanted: Program): string => {
  server ??= serve()
  const ticket = crypto.randomUUID()
  tickets.set(ticket, wanted)
  setTimeout(() => tickets.delete(ticket), TICKET_MILLISECONDS).unref()
  return `ws://${HOST}:${server.port}/?ticket=${ticket}`
}

export const closeTerminals = (): void => {
  for (const program of running) program.kill()
  server?.stop(true)
  server = undefined
}
