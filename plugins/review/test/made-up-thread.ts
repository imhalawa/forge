import { changeComment } from '../src/commands/change-review-comment'
import type { ChangedFile } from '../src/domain/changed-file'
import { FOLDER, madeUpReview } from './made-up-review'

const PATCH = '@@ -1,2 +1,2 @@\n keep\n-old\n+new\n'
export const widget: ChangedFile = {
  path: 'widget.txt', state: 'changed', isStaged: false, version: 'v1', patch: PATCH,
  additions: 1, deletions: 1, isBinary: false,
}
export const linkOf = (from: string, at: number) =>
  ({ from, name: 'agent.works-on', to: `git:${FOLDER}`, by: 'claude', at })
export const comment = { change: 'add' as const, path: 'widget.txt', line: 2, side: 'new' as const, text: 'Why new?' }
export const sentTo = (asked: { name: string; address?: string; input?: unknown }[]) =>
  asked.filter(({ name }) => name === 'send-session-message')
    .map(({ address, input }) => ({ address, text: (input as { text: string }).text }))

export const threaded = async () => {
  const made = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)] })
  const { comments } = await changeComment(made.reviewed, { ...comment, send: true })
  return { ...made, id: comments[0]!.id }
}
