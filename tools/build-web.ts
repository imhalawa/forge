import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const WEB = resolve(import.meta.dir, '..', 'web')
const SOURCE = join(WEB, 'src')
const PAGE = join(WEB, 'dist')

export const buildWeb = async (folder = PAGE) => {
  mkdirSync(folder, { recursive: true })
  const built = await Bun.build({ entrypoints: [join(SOURCE, 'app.tsx')], outdir: folder, target: 'browser', minify: { whitespace: true, syntax: true }, define: { 'process.env.NODE_ENV': '"production"' } })
  if (!built.success) throw new AggregateError(built.logs, 'the web page did not build')
  copyFileSync(join(SOURCE, 'index.html'), join(folder, 'index.html'))
}

export const isWebCurrent = async (folder: string): Promise<boolean> => {
  await buildWeb(folder)
  return ['app.js', 'app.css', 'index.html'].every(file => existsSync(join(PAGE, file)) && readFileSync(join(folder, file)).equals(readFileSync(join(PAGE, file))))
}

if (import.meta.main) {
  const folder = process.argv[2]
  if (!folder) await buildWeb()
  else if (!(await isWebCurrent(resolve(folder)))) {
    console.error('web/dist is older than web/src: run `bun tools/build-web.ts`')
    process.exit(1)
  }
}
