import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PAGE = join(import.meta.dir, 'page')
const SOURCE = join(PAGE, 'src')

const EDITOR_FILES = [
  { from: 'esm/vs/base/browser/ui/codicons/codicon/codicon.ttf', to: 'codicon.ttf' },
  { from: 'LICENSE', to: 'monaco-license.txt' },
  { from: 'ThirdPartyNotices.txt', to: 'monaco-notices.txt' },
]

const FLUENT = '@fluentui/react-components'

const everyFluentName = async (): Promise<Record<string, string>> => {
  const loaded = await import(Bun.resolveSync(FLUENT, SOURCE))
  const names = Object.keys(loaded).filter(name => name !== 'default' && name !== '__esModule').join(', ')
  const code = `import { ${names} } from '${FLUENT}'\nexport const fluent = { ${names} }\n`
  return { [join(SOURCE, 'ui', 'shared-fluent.ts')]: code }
}

export const build = async (outputFolder: string): Promise<void> => {
  const output = join(outputFolder, 'page')
  mkdirSync(output, { recursive: true })

  const result = await Bun.build({
    entrypoints: [join(SOURCE, 'app.tsx')],
    outdir: output,
    files: await everyFluentName(),
    target: 'browser',
    minify: true,
    splitting: true,
    naming: { chunk: 'chunk-[hash].[ext]' },
    external: ['*.ttf'],
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const worker = await Bun.build({
    entrypoints: [Bun.resolveSync('monaco-editor/editor/editor.worker.js', import.meta.dir)],
    outdir: output,
    target: 'browser',
    minify: true,
    naming: 'editor.worker.js',
  })
  const failed = [result, worker].filter(built => !built.success)
  if (failed.length > 0) throw new AggregateError(failed.flatMap(built => built.logs), 'The web page did not build.')

  copyFileSync(join(SOURCE, 'index.html'), join(output, 'index.html'))
  const editor = join(dirname(Bun.resolveSync('monaco-editor', import.meta.dir)), '../..')
  for (const { from, to } of EDITOR_FILES) copyFileSync(join(editor, from), join(output, to))
}
