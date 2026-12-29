import type { PluginPreview } from '../domain/plugin'

export type Failure = { code: string; message: string; fix?: string; url?: string }

type Answer<Value> = { value?: Value; problem?: Failure }

const ACCESS = 'forge-web-key'
export const NOT_RUNNING: Failure = {
  code: 'unavailable',
  message: 'Forge is not running.',
  fix: 'Start forge, then this page goes on by itself.',
}

const readKey = (): string | undefined => {
  if (!globalThis.location) return undefined
  const given = new URLSearchParams(location.hash.slice(1))
  const key = given.get('key')
  if (!key) return localStorage.getItem(ACCESS) ?? undefined

  localStorage.setItem(ACCESS, key)
  const about = given.get('about')
  history.replaceState(null, '', about ? `/#/open/${encodeURIComponent(about)}` : '/#/home')
  return key
}

export const key = readKey()

export const authorized = (): Record<string, string> => ({ 'x-forge-key': key ?? '' })

const send = async <Value>(path: string, body: BodyInit): Promise<Value> => {
  const response = await fetch(path, { method: 'POST', headers: authorized(), body }).catch(() => {
    throw NOT_RUNNING
  })
  const answer = (await response.json()) as Answer<Value>
  if (answer.problem) throw answer.problem
  return answer.value as Value
}

export const call = <Value>(method: string, params: object = {}): Promise<Value> =>
  send<Value>('/api/call', JSON.stringify({ method, params }))

export const request = <Value>(name: string, address?: string, input?: unknown): Promise<Value> =>
  call<Value>('request', { name, address, input })

export const act = <Value>(name: string, address?: string, input?: unknown, provider?: string) =>
  call<Value>('request', { name, address, input, provider, commandId: crypto.randomUUID() })

export const inspect = (file: File): Promise<PluginPreview> => send('/api/plugins/inspect', file)

export const install = (file: File): Promise<unknown> => send('/api/plugins', file)

export const upload = (file: File): Promise<{ path: string }> =>
  send(`/api/attachments?name=${encodeURIComponent(file.name)}`, file)

export const attachedFile = async (name: string): Promise<Blob> => {
  const response = await fetch(`/api/attachments/${name}`, { headers: authorized() })
  if (!response.ok) throw new Error('The file is gone.')
  return response.blob()
}

export const toFailure = (error: unknown): Failure => {
  const isFailure = typeof error === 'object' && error !== null && 'code' in error
  if (isFailure) return error as Failure
  return { code: 'failed', message: error instanceof Error ? error.message : String(error) }
}
