import { Plugin } from '../../../packages/sdk/src'
import { rulesFor } from './rules'

type Settings = {
  ownRules: string
}

const plugin = new Plugin<Settings>('dotnet', '1.1.0')

plugin
  .offer('read-coding-rules', ({ input, settings }) => {
    const rules = rulesFor(input.path, settings.ownRules)
    return rules && { rules }
  })
  .start()
