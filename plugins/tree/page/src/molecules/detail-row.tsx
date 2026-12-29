import { TableCell, TableCellLayout, TableRow } from '@fluentui/react-components'
import type { CSSProperties } from 'react'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { sentence, standingOf, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'
import {
  ActionButtons, CountList, LastKnown, People, type Press, RowLabel, StandingIcon, useRowActions, useSource, Words,
} from '@imhalawa/forge-web/ui'

const LEVEL_PIXELS = 24

export type Leveled = { item: WorkItem; level: number }

type Props = Leveled & { isAsked: boolean; told: string; isBusy: boolean; press: Press }

export const DetailRow = ({ item, level, isAsked, told, isBusy, press }: Props) => {
  const { node, address, isOld, isReference } = item
  const { withOpeners } = useRowActions()
  const source = useSource()(address)
  const state = node.state && sentence(node.state)
  const facts = [state === told ? undefined : state, node.note].filter(fact => fact !== undefined && fact !== '')
  const own = node.actions ?? []
  const buttons = item.id === address ? withOpeners(own, address) : own

  return (
    <TableRow style={{ '--level': `${level * LEVEL_PIXELS}px` } as CSSProperties}>
      <TableCell style={{ paddingLeft: 'calc(8px + var(--level))' }}>
        <TableCellLayout media={<StandingIcon standing={standingOf(node)} words={node.state} />}>
          <span className="tree-detail-text">
            <RowLabel text={titleIn(node.label)} url={node.url} />
            <span className="tree-detail-facts muted">
              {facts.map(fact => <span key={fact}><Words text={fact!} /></span>)}
              <CountList counts={node.counts} />
              {isOld && <LastKnown />}
              {isReference && <span>Shown above</span>}
            </span>
            <People people={node.people} />
          </span>
        </TableCellLayout>
      </TableCell>
      <TableCell>
        <ActionButtons actions={isAsked ? [] : buttons} address={address} isBusy={isBusy} press={press} />
      </TableCell>
      <TableCell>
        {item.id === address && <source.Icon fontSize={16} aria-label={source.name} title={source.name} />}
      </TableCell>
    </TableRow>
  )
}
