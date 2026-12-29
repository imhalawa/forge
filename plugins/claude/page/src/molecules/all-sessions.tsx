import { Link } from '@fluentui/react-components'
import {
  CheckmarkRegular, type FluentIcon, PersonQuestionMarkRegular, PlayRegular, EyeRegular,
} from '@fluentui/react-icons'
import { timeSince } from '@imhalawa/forge-sdk/work/session'

export type ListedSession = {
  address: string
  title: string
  doing?: string
  since?: number
  folder?: string
  files?: number
}

export type SessionGroup = { name: string; sessions: ListedSession[] }

const ICONS: Record<string, FluentIcon> = {
  'Needs input': PersonQuestionMarkRegular,
  'Ready for review': EyeRegular,
  Working: PlayRegular,
  Done: CheckmarkRegular,
}
const MARKS = /\*\*|`|^#+ /gmu

const changed = (files?: number): string | undefined => {
  if (files === undefined) return undefined
  return files === 1 ? '1 file changed' : `${files} files changed`
}

const SessionLine = ({ session, onPick }: { session: ListedSession; onPick: () => void }) => {
  const { title, doing, since, folder, files } = session
  return (
    <li>
      <Link as="button" onClick={onPick}>{title}</Link>
      <span className="all-doing">{doing?.replace(MARKS, '') ?? 'Nothing yet'}</span>
      <span className="muted">{timeSince(since)}</span>
      {folder && <span className="muted code-text" title={folder}>{folder.split('/').slice(-2).join('/')}</span>}
      <span className="muted">{changed(files)}</span>
    </li>
  )
}

type Props = { groups: SessionGroup[]; onPick: (address: string) => void }

export const AllSessions = ({ groups, onPick }: Props) => (
  <>
    {groups.map(({ name, sessions }) => {
      const Icon = ICONS[name]!
      return (
        <section key={name} className="all-group" aria-label={name}>
          <h3><Icon fontSize={16} aria-hidden="true" />{name} ({sessions.length})</h3>
          <ul>
            {sessions.map(session => (
              <SessionLine key={session.address} session={session} onPick={() => onPick(session.address)} />
            ))}
          </ul>
        </section>
      )
    })}
  </>
)
