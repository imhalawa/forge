import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

export const choice = fields({ label: text }, { about: text })

export const question = fields({ id: text, text, choices: list(choice) }, { part: text })
