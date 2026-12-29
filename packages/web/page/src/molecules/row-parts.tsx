import { Link } from '@fluentui/react-components'
import { HistoryRegular } from '@fluentui/react-icons'

import { PersonChip } from '../atoms/person-chip'
import { Words } from '../atoms/words'
import type { Person } from '../domain/tree-node'

export const RowLabel = ({ text, url }: { text: string; url?: string }) =>
  url ? <Link href={url} target="_blank" rel="noreferrer">{text}</Link> : <span><Words text={text} /></span>

export const LastKnown = () => (
  <span className="old"><HistoryRegular fontSize={16} aria-hidden="true" />Last known</span>
)

export const People = ({ people }: { people?: Person[] }) => {
  if (!people?.length) return null
  return <span className="people">{people.map(person => <PersonChip key={person.name} {...person} />)}</span>
}
