import { conversationIn } from '../domain/conversation'
import { type Glimpse, latestDoing, latestSaid, titleIn } from '../domain/glimpse'
import { linesUntil, pathOf } from './session-file'

type Kept = { path: string; size: number; glimpse: Glimpse }

const kept = new Map<string, Kept>()

export const glimpseOf = async (sessionId: string, folder: string): Promise<Glimpse> => {
  const key = `${folder} ${sessionId}`
  const before = kept.get(key)
  const path = before?.path ?? (await pathOf({ sessionId }, folder))
  if (!path) return {}

  const { size } = Bun.file(path)
  if (size === 0) return before?.glimpse ?? {}
  if (before?.size === size) return before.glimpse

  const hasTitle = (lines: string[]) => before?.glimpse.title !== undefined || titleIn(lines) !== undefined
  const lines = await linesUntil(path, hasTitle)
  const conversation = conversationIn(lines)
  const glimpse = {
    title: titleIn(lines) ?? before?.glimpse.title,
    doing: latestDoing(conversation) ?? before?.glimpse.doing,
    said: latestSaid(conversation.messages) ?? before?.glimpse.said,
  }
  kept.set(key, { path, size, glimpse })
  return glimpse
}
