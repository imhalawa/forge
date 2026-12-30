import { closeTerminals } from '../adapters/terminal-server'

export const when = 'stop'

export default async () => closeTerminals()
