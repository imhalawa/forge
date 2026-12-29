import { Avatar, Link } from '@fluentui/react-components'
import type { Person } from '@imhalawa/forge-sdk/work/tree-node'

export const PersonChip = ({ name, url, state }: Person) => (
  <span className="person">
    <Avatar size={24} name={name} aria-hidden="true" />
    {url ? <Link href={url} target="_blank" rel="noreferrer">{name}</Link> : <span>{name}</span>}
    {state && <span className="muted">{state}</span>}
  </span>
)
