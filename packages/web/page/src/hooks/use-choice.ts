import { choiceOf, type Opened, type ToldSession } from '../domain/session-choice'
import type { Shell } from '../domain/shell'
import { useSessions } from './use-sessions'

export const useChoice = (shell: Shell) => {
  const { sessions, everyone, links, isRead } = useSessions()
  const { address: here, work } = shell.useActive()
  const [opened, setOpened] = shell.useContext<Opened>('opened')
  const [told] = shell.useContext<ToldSession>('session')
  const choice = choiceOf({ sessions, everyone, links, here, work, opened, told })
  const pick = (address: string) => setOpened({ address, on: choice.scope })

  const isOnAddress = here !== undefined
  return { ...choice, everyone, isRead, isOnAddress, focus: opened?.focus, picked: opened?.address, pick }
}
