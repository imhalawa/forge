import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PAGE = join(import.meta.dir, 'page')
const SOURCE = join(PAGE, 'src')
const MODULES = join(PAGE, 'node_modules')
const FONTS = join(MODULES, '@fontsource-variable')
const FONT_FILES = [
  { from: join('geist', 'files', 'geist-latin-wght-normal.woff2'), to: 'geist.woff2' },
  { from: join('geist-mono', 'files', 'geist-mono-latin-wght-normal.woff2'), to: 'geist-mono.woff2' },
  { from: join('geist', 'LICENSE'), to: 'geist-license.txt' },
]

const installDependencies = async (): Promise<void> => {
  if (existsSync(MODULES)) return
  const program = Bun.spawn(['bun', 'install', '--frozen-lockfile'], { cwd: PAGE, stdout: 'ignore', stderr: 'inherit' })
  const exitCode = await program.exited
  if (exitCode !== 0) throw new Error('The dependencies of the web page could not be installed.')
}

export const build = async (outputFolder: string): Promise<void> => {
  const output = join(outputFolder, 'page')
  mkdirSync(output, { recursive: true })
  await installDependencies()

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
  for (const { from, to } of FONT_FILES) copyFileSync(join(FONTS, from), join(output, to))
}
