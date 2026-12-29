export type Failure = { code: string; message: string; fix?: string; url?: string }

export const NOT_RUNNING: Failure = {
  code: 'unavailable',
  message: 'Forge is not running.',
  fix: 'Start forge, then this page goes on by itself.',
}
