type Kind = { mark?: string; tone: string }

const KINDS: Record<string, Kind> = {
  cs: { mark: 'C#', tone: 'violet' },
  csproj: { mark: '<>', tone: 'violet' },
  sln: { mark: 'SL', tone: 'violet' },
  ts: { mark: 'TS', tone: 'blue' },
  tsx: { mark: 'TX', tone: 'blue' },
  js: { mark: 'JS', tone: 'amber' },
  jsx: { mark: 'JX', tone: 'amber' },
  json: { mark: '{}', tone: 'amber' },
  md: { mark: 'M↓', tone: 'blue' },
  yml: { mark: 'Y:', tone: 'red' },
  yaml: { mark: 'Y:', tone: 'red' },
  css: { mark: '#', tone: 'blue' },
  html: { mark: '<>', tone: 'red' },
  xml: { mark: '<>', tone: 'green' },
  props: { mark: '<>', tone: 'green' },
  sh: { mark: '$_', tone: 'green' },
  py: { mark: 'PY', tone: 'green' },
  sql: { mark: 'DB', tone: 'amber' },
  tf: { mark: 'TF', tone: 'violet' },
}

export const extensionOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

export const fileKind = (path: string): Kind => KINDS[extensionOf(path)] ?? { tone: 'quiet' }
