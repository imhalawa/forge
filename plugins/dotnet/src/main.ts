import { Plugin } from '@imhalawa/forge-sdk'
import { rulesFor } from './rules'

type Settings = {
  ownRules: string
}

const plugin = new Plugin<Settings>()

plugin
  .offer('read-coding-rules', ({ input, settings }) => {
    const rules = rulesFor(input.path, settings.ownRules)
    return rules && { rules }
  })
  .start()
