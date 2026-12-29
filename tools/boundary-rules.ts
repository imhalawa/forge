import { dirname, join } from 'node:path'
import ts from 'typescript'

export type Names = {
  queries: string[]
  plugins: { id: string; name: string }[]
}

type Piece = { line: number; text: string }

const SHELL_ASKS = ['read-tree', 'read-tree-node']
const CODE = /\.tsx?$/u
const UI = '@imhalawa/forge-web/ui'
const PAGE = '@imhalawa/forge-web'
const PLUGIN = /^plugins\/[^/]+\//u
const ROLES = ['separator', 'toolbar', 'complementary']
const TAG_ROLES: Record<string, string> = {
  aside: 'complementary', hr: 'separator', Toolbar: 'toolbar', Divider: 'separator',
}

const parsed = (path: string, text: string): ts.SourceFile =>
  ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)

const nodesOf = (node: ts.Node): ts.Node[] => [node, ...node.getChildren().flatMap(nodesOf)]

const lineOf = (node: ts.Node): number => {
  const file = node.getSourceFile()
  const blank = node.getFullText().length - node.getFullText().trimStart().length
  const start = ts.isJsxText(node) ? node.pos + blank : node.getStart()
  return file.getLineAndCharacterOfPosition(start).line + 1
}

const isWords = (node: ts.Node): node is ts.LiteralLikeNode =>
  ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)

const piecesOf = (path: string, text: string): Piece[] => {
  if (!CODE.test(path)) return text.split('\n').map((line, index) => ({ line: index + 1, text: line }))
  return nodesOf(parsed(path, text)).filter(isWords).map(node => ({ line: lineOf(node), text: node.text }))
}

const asWord = (name: string): RegExp =>
  new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?![\\w-])`, 'u')

const namedIn = (text: string, { queries, plugins }: Names): string[] => [
  ...queries.filter(name => name === text && !SHELL_ASKS.includes(name)).map(name => `names ${name} of a plugin`),
  ...plugins.filter(({ id }) => text.startsWith(`${id}:`)).map(({ id }) => `names an address of ${id}`),
  ...plugins.filter(({ name }) => asWord(name).test(text)).map(({ name }) => `names the plugin ${name}`),
]

export const webProblems = (path: string, text: string, names: Names): string[] =>
  piecesOf(path, text).flatMap(piece => namedIn(piece.text, names).map(problem => `${path}:${piece.line}: ${problem}`))

const roleIn = (node: ts.Node): string | undefined => {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) return TAG_ROLES[node.tagName.getText()]
  if (!ts.isJsxAttribute(node) && !ts.isPropertyAssignment(node)) return undefined
  if (node.name.getText() !== 'role' || !node.initializer) return undefined
  return nodesOf(node.initializer).filter(isWords).map(word => word.text).find(word => ROLES.includes(word))
}

const importedBy = (node: ts.Node): string | undefined => {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return node.moduleSpecifier && (node.moduleSpecifier as ts.StringLiteral).text
  }
  if (!ts.isCallExpression(node) || node.expression.kind !== ts.SyntaxKind.ImportKeyword) return undefined
  const [from] = node.arguments
  return from && ts.isStringLiteralLike(from) ? from.text : undefined
}

const leaves = (path: string, imported: string): boolean => {
  if (imported.startsWith(PAGE)) return imported !== UI
  if (!imported.startsWith('.')) return false
  return !join(dirname(path), imported).startsWith(PLUGIN.exec(path)![0])
}

export const pageProblems = (path: string, text: string): string[] =>
  nodesOf(parsed(path, text)).flatMap(node => {
    const role = roleIn(node)
    const imported = importedBy(node)
    const found = [
      role && `draws a ${role}`,
      imported && leaves(path, imported) && `imports ${imported}, which is not for plugins`,
    ]
    return found.filter(Boolean).map(problem => `${path}:${lineOf(node)}: ${problem}`)
  })
