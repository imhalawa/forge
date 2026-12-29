import type { BunPlugin } from 'bun'

export const SHARED = [
  'react', 'react/jsx-runtime', 'react-dom', '@fluentui/react-components', '@reduxjs/toolkit', 'react-redux',
  '@imhalawa/forge-web/ui',
] as const

const NAMESPACE = 'forge-shared'
const FILTER = new RegExp(`^(${SHARED.join('|')})$`, 'u')

export const sharedModules: BunPlugin = {
  name: NAMESPACE,
  setup(build) {
    build.onResolve({ filter: FILTER }, ({ path }) => ({ path, namespace: NAMESPACE }))
    build.onLoad({ filter: /.*/u, namespace: NAMESPACE }, ({ path }) => ({
      contents: `module.exports = globalThis.forgeShared[${JSON.stringify(path)}]`,
      loader: 'js',
    }))
  },
}
