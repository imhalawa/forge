import { join } from 'node:path'

export const build = async (outputFolder: string): Promise<void> => {
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, 'src', 'mcp', 'main.ts')],
    outdir: outputFolder,
    naming: 'mcp.js',
    target: 'bun',
  })
  if (!result.success) throw new AggregateError(result.logs, 'The MCP server could not be bundled.')
}
