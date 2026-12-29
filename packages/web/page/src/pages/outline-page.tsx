import { Input, Tree } from '@fluentui/react-components'
import { FilterRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { Failure } from '../core-client/core-client'
import { unreadable } from '../hooks/use-work'
import { filterTree } from '../domain/filtered-tree'
import { useActions } from '../hooks/use-actions'
import { useAsked } from '../hooks/use-asked'
import { reviewerIn } from '../domain/plugin-needs'
import type { DrawnNode } from '../domain/tree-node'
import type { PluginOverview } from '../domain/plugin'
import { Confirm } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { WorkRow } from '../organisms/work-row'

type Props = { address?: string; plugins?: PluginOverview[] }

const UNDER_ONE_THING = 'read-tree'

export const OutlinePage = ({ address, plugins = [] }: Props) => {
  const tree = useAsked<{ roots: DrawnNode[] }>('request', { name: UNDER_ONE_THING, address })
  const undrawable = tree.value && unreadable(tree.value)
  const roots = tree.value && !undrawable ? tree.value.roots : undefined
  return (
    <OutlineList title="Work" plugins={plugins} roots={roots} problem={tree.problem ?? undrawable}
      reload={tree.reload} />
  )
}

type ListProps = {
  title: string
  plugins: PluginOverview[]
  roots?: DrawnNode[]
  problem?: Failure
  reload: () => Promise<void>
}

export const OutlineList = ({ title, plugins, roots: read, problem, reload }: ListProps) => {
  const [filter, setFilter] = useState('')
  const { press, isBusy, failure, question, close } = useActions(reload)

  const reviewer = reviewerIn(plugins)
  const rowActions = { press, isBusy, isFiltering: filter !== '', reviewer }
  const isRead = read !== undefined
  const roots = filterTree(read ?? [], filter)
  const nothing = filter ? 'Nothing matches the filter' : 'Nothing here yet'

  return (
    <main className="sheet">
      <header className="island page-head">
        <h1>{title}</h1>
        <span className="push" />
        <Input
          className="filter"
          contentBefore={<FilterRegular aria-hidden="true" />}
          aria-label={`Filter ${title}`}
          placeholder="Filter"
          value={filter}
          onChange={(_event, data) => setFilter(data.value)}
        />
      </header>
      <ProblemNotice problem={problem} />
      <ProblemNotice problem={failure} />
      {!isRead && !problem && <p className="muted panel-words">Reading</p>}
      {isRead && roots.length === 0 && <p className="muted panel-words">{nothing}</p>}
      {roots.length > 0 && (
        <Tree className="run-tree island" aria-label="Items">
          {roots.map(root => <WorkRow key={root.address} value={root.address} {...root} actions={rowActions} />)}
        </Tree>
      )}
      <Confirm question={question} onClose={close} />
    </main>
  )
}
