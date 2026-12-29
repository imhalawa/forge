import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ICONS } from '@imhalawa/veneer/icons'

import { pluginIcon } from '../page/src/atoms/node-icon'

const PROVIDERS = ['claude', 'jira', 'github', 'teamcity', 'datadog'] as const

test('each provider plugin shows its own Veneer icon', async () => {
  for (const id of PROVIDERS) {
    const manifest = await Bun.file(`${import.meta.dir}/../../../plugins/${id}/manifest.json`).json()
    const Icon = pluginIcon(manifest.icon)

    expect(renderToStaticMarkup(<Icon aria-label={id} />)).toContain(ICONS[id])
  }
})
