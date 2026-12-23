import { startServer, type WebServer } from './web-server'

let server: WebServer | undefined

export const openServer = (options: Parameters<typeof startServer>[0]): void => {
  server = startServer(options)
}

export const closeServer = (): void => {
  void server?.stop()
}

export const runningServer = (): WebServer | undefined => server
