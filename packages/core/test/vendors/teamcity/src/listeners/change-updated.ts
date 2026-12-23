import type { CoreEvent, PluginContext } from '@imhalawa/forge-sdk'

export default async ({ address = '', data }: CoreEvent, { core }: PluginContext<object>): Promise<void> => {
  if (data.state !== 'merged') return
  const deploy = `teamcity:${address}`
  await core.commit({
    links: [{ from: address, name: 'deploy.runs', to: deploy }],
    events: [{ name: 'deploy-updated', address: deploy }],
  })
}
