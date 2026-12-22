import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const WEB = resolve(import.meta.dir, '..', 'web')
const SOURCE = join(WEB, 'src')
const PAGE = join(WEB, 'dist')
const FONTS = join(WEB, 'node_modules', '@fontsource-variable')
const FONT_FILES = [
  { from: join('geist', 'files', 'geist-latin-wght-normal.woff2'), to: 'geist.woff2' },
  { from: join('geist-mono', 'files', 'geist-mono-latin-wght-normal.woff2'), to: 'geist-mono.woff2' },
  { from: join('geist', 'LICENSE'), to: 'geist-license.txt' },
]
const FINGERPRINT = 'sources.sha256'

const fingerprint = (): string => {
  const hasher = new Bun.CryptoHasher('sha256')
  const sources = [import.meta.path, join(WEB, 'package.json'), join(WEB, 'bun.lock'), ...readdirSync(SOURCE, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort()]
  for (const source of sources) hasher.update(`${relative(WEB, source).replaceAll('\\', '/')}\n`).update(readFileSync(source))
  return `${hasher.digest('hex')}\n`
}

export const buildWeb = async (folder = PAGE) => {
  mkdirSync(folder, { recursive: true })
  const built = await Bun.build({ entrypoints: [join(SOURCE, 'app.tsx')], outdir: folder, target: 'browser', minify: true, external: ['*.woff2'], define: { 'process.env.NODE_ENV': '"production"' } })
  if (!built.success) throw new AggregateError(built.logs, 'the web page did not build')
  copyFileSync(join(SOURCE, 'index.html'), join(folder, 'index.html'))
  for (const { from, to } of FONT_FILES) copyFileSync(join(FONTS, from), join(folder, to))
  writeFileSync(join(folder, FINGERPRINT), fingerprint())
}

export const isWebCurrent = async (folder: string): Promise<boolean> => {
  await buildWeb(folder)
  return existsSync(join(PAGE, FINGERPRINT)) && readFileSync(join(PAGE, FINGERPRINT), 'utf8') === fingerprint()
}

if (import.meta.main) {
  const folder = process.argv[2]
  if (!folder) await buildWeb()
  else if (!(await isWebCurrent(resolve(folder)))) {
    console.error('web/dist is older than web/src: run `bun tools/build-web.ts`')
    process.exit(1)
  }
}
