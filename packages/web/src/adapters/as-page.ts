import type { Call } from './core-calls'

export const asPage = (call: Call, pageKey: string): Call => (method, parameters) =>
  call(method, method === 'request' ? { ...parameters, pageKey } : parameters)
