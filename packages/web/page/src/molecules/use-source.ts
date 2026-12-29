import { pluginIcon } from '../atoms/node-icon'
import type { PluginOverview } from '../domain/plugin'
import { pluginIconOf, pluginOf } from '../domain/plugin-needs'
import { useAsked } from '../hooks/use-asked'

export const useSource = () => {
  const plugins = useAsked<PluginOverview[]>('plugins.list').value ?? []
  return (address: string) =>
    ({ name: pluginOf(address, plugins), Icon: pluginIcon(pluginIconOf(address, plugins)) })
}
