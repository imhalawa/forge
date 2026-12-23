import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PAGE = join(import.meta.dir, 'page')
const SOURCE = join(PAGE, 'src')
const FONT_FILES = [
  { from: '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', to: 'geist.woff2' },
  { from: '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2', to: 'geist-mono.woff2' },
  { from: '@fontsource-variable/geist/LICENSE', to: 'geist-license.txt' },
]

export const build = async (outputFolder: string): Promise<void> => {
  const output = join(outputFolder, 'page')
  mkdirSync(output, { recursive: true })

  const result = await Bun.build({
    entrypoints: [join(SOURCE, 'app.tsx')],
    outdir: output,
    target: 'browser',
    minify: true,
    external: ['*.woff2'],
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  if (!result.success) throw new AggregateError(result.logs, 'The web page did not build.')

  copyFileSync(join(SOURCE, 'index.html'), join(output, 'index.html'))
  for (const { from, to } of FONT_FILES) {
    const font = Bun.resolveSync(from, import.meta.dir)
    copyFileSync(font, join(output, to))
  }
}
