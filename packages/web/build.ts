import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PAGE = join(import.meta.dir, 'page')
const SOURCE = join(PAGE, 'src')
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
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  if (!result.success) throw new AggregateError(result.logs, 'Failed to build the web page.')

  copyFileSync(join(SOURCE, 'index.html'), join(output, 'index.html'))
}
