import { Link } from '@fluentui/react-components'
import { OpenRegular } from '@fluentui/react-icons'
import type { WorkItem } from '@imhalawa/forge-sdk/work/work-item'
import { useSource } from '@imhalawa/forge-web/ui'

export const OutsideLink = ({ item }: { item: WorkItem }) => {
  const { name, Icon } = useSource()(item.address)
  return (
    <Link className="with-icon" href={item.node.url} target="_blank" rel="noreferrer">
      <Icon fontSize={16} aria-label={name} title={name} />
      Open in {name}<OpenRegular fontSize={16} aria-hidden="true" />
    </Link>
  )
}
