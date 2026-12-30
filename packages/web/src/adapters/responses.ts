import { toProblem } from '@imhalawa/forge-sdk'
import { TERMINAL_PORTS } from '@imhalawa/forge-sdk/terminal-ports'

const TERMINALS = TERMINAL_PORTS.map(port => `ws://127.0.0.1:${port}`).join(' ')

export const SAFE_HEADERS = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src data: blob:",
    "worker-src 'self'",
    `connect-src 'self' data: ${TERMINALS}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
}

export const notFound = (): Response => new Response('Not found', { status: 404 })

export const answerWith = (value: unknown, status = 200): Response =>
  Response.json({ value }, { status, headers: SAFE_HEADERS })

export const problemResponse = (error: unknown, status = 400): Response => {
  const problem = toProblem(error).toShape()
  return Response.json({ problem }, { status, headers: SAFE_HEADERS })
}
