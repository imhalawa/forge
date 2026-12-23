export type Point = {
  at: number
  value: number
}

export type Series = {
  name: string
  points: Point[]
}

export type Window = {
  from: number
  to: number
}

export const DEFAULT_MINUTES = 15

export const lastMinutes = (minutes: number): Window => {
  const to = Math.floor(Date.now() / 1000)
  return { from: to - minutes * 60, to }
}
