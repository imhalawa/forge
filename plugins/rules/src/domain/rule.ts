export type Rule = {
  title: string
  text: string
  paths: string[]
}

type Head = { paths?: string | string[] } | null

const HEAD = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/u

export const parseRule = (title: string, content: string): Rule => {
  const head = HEAD.exec(content)
  const { paths = [] } = (head ? (Bun.YAML.parse(head[1]!) as Head) : undefined) ?? {}
  return { title, text: content.slice(head?.[0].length ?? 0).trim(), paths: [paths].flat() }
}

export const isFor = ({ paths }: Rule, file: string): boolean =>
  paths.length === 0 || paths.some(path => new Bun.Glob(path).match(file))
