export type Failure = { code: string; message: string; fix?: string; url?: string }

export const NOT_RUNNING: Failure = {
  code: 'unavailable',
  message: 'Forge is not running.',
  fix: 'Start Forge. This page reconnects automatically.',
}

export const toFailure = (error: unknown): Failure => {
  const isFailure = typeof error === 'object' && error !== null && 'code' in error
  if (isFailure) return error as Failure
  return { code: 'failed', message: error instanceof Error ? error.message : String(error) }
}
