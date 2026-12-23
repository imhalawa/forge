import { anything } from '@imhalawa/forge-sdk/shapes'

export const about = 'One made-up deploy, done everywhere.'
export const output = anything

const ENVIRONMENTS = ['testing', 'acceptance', 'production']

export default () => ({ steps: ENVIRONMENTS.map(environment => ({ environment, state: 'done' })) })
