export type States = Record<string, Record<string, string>>

export type Settings = {
  host: string
  program: string
  states: States
}
