import { join } from 'node:path'

const PROGRAMS = { 'mcp.js': ['mcp', 'main.ts'], 'permission.js': ['permission-hook.ts'] }

export const build = async (outputFolder: string): Promise<void> => {
  for (const [naming, path] of Object.entries(PROGRAMS)) {
    const result = await Bun.build({
      entrypoints: [join(import.meta.dir, 'src', ...path)],
      outdir: outputFolder,
      naming,
      target: 'bun',
    })
    if (!result.success) throw new AggregateError(result.logs, `${naming} could not be bundled.`)
  }
}
