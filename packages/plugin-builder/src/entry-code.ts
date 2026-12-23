import { heardEvents } from './file-rules'
import type { PluginFile } from './plugin-files'

const MOMENTS: Record<string, string> = { start: 'atStart', stop: 'atStop' }

const wiringOf = (file: PluginFile, variable: string): string[] => {
  const { folder, name, exported } = file
  if (folder === 'events') return []
  if (folder === 'listeners') return heardEvents(file).map(event => `plugin.on('${event}', ${variable})`)
  if (folder !== 'jobs') return [`plugin.offer('${name}', ${variable})`]
  if (exported.when) return [`plugin.${MOMENTS[String(exported.when)]}(${variable})`]
  return [`plugin.every(${exported.everySeconds}, ${variable})`]
}

export const entryCode = (files: PluginFile[]): string => {
  const wired = files.filter(({ folder }) => folder !== 'events')
  const imports = wired.map(({ path }, index) => `import file${index} from './${path}'`)
  const wiring = wired.flatMap((file, index) => wiringOf(file, `file${index}`))
  return [
    "import { Plugin } from '@imhalawa/forge-sdk'",
    ...imports,
    'const plugin = new Plugin()',
    ...wiring,
    'void plugin.start()',
  ].join('\n')
}
