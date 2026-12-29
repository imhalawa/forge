import { Link } from '@fluentui/react-components'
import { HistoryRegular } from '@fluentui/react-icons'
import type { Person } from '@imhalawa/forge-sdk/work/tree-node'

import { PersonChip } from '../atoms/person-chip'
import { Words } from '../atoms/words'

export const RowLabel = ({ text, url }: { text: string; url?: string }) =>
  url ? <Link href={url} target="_blank" rel="noreferrer">{text}</Link> : <span><Words text={text} /></span>

export const LastKnown = () => (
  <span className="old"><HistoryRegular fontSize={16} aria-hidden="true" />Not up to date</span>
)

export const People = ({ people }: { people?: Person[] }) => {
  if (!people?.length) return null
  return <span className="people">{people.map(person => <PersonChip key={person.name} {...person} />)}</span>
}
