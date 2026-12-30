import { readPlugin, type PluginPackage } from './manifest'
import { unpackZip } from '../unpack-zip'

export const unpackPlugin = (zipPath: string, pluginsFolder: string): Promise<PluginPackage> =>
  unpackZip(zipPath, { into: pluginsFolder, prefix: 'plugin-', code: 'invalid-plugin', read: readPlugin })
