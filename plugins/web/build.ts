import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PAGE = join(import.meta.dir, 'page')
const SOURCE = join(PAGE, 'src')
const FONTS = '@fontsource-variable'
const FONT_FILES = [
  { from: `${FONTS}/inter/files/inter-latin-wght-normal.woff2`, to: 'inter.woff2' },
  { from: `${FONTS}/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2`, to: 'jetbrains-mono.woff2' },
  { from: `${FONTS}/inter/LICENSE`, to: 'inter-license.txt' },
  { from: `${FONTS}/jetbrains-mono/LICENSE`, to: 'jetbrains-mono-license.txt' },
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
