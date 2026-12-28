import { Input } from '@fluentui/react-components'
import { ArrowLeftRegular, FilterRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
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

type Props = {
  title?: string
  query?: string
  address?: string
}

const UNDER_ONE_THING = 'read-tree'

export const OutlinePage = ({ title = 'Work', query = UNDER_ONE_THING, address }: Props) => {
  const asked = { name: query, address }
  const isPart = query === UNDER_ONE_THING
  const tree = useAsked<{ roots: DrawnNode[] }>('request', asked)
  const plugins = useAsked<PluginOverview[]>('plugins.list')
  const [filter, setFilter] = useState('')
  const { press, isBusy, failure, question, close } = useActions(tree.reload)

  const reviewer = reviewerIn(plugins.value ?? [])
  const rowActions = { press, isBusy, isFiltering: filter !== '', reviewer }
  const undrawable = tree.value && unreadable(tree.value)
  const isRead = tree.value !== undefined && !undrawable
  const roots = filterTree(isRead ? tree.value!.roots : [], filter)

  return (
    <main className="page">
      <div className="page-head">
        {isPart && (
          <Tool icon={<ArrowLeftRegular />} label="Back to Home" onPress={() => { location.hash = '#/home' }} />
        )}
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
      </div>
      <ProblemNotice problem={tree.problem} />
      <ProblemNotice problem={undrawable} />
      <ProblemNotice problem={failure} />
      {!tree.value && !tree.problem && <Empty title="Reading" />}
      {isRead && roots.length === 0 && <Empty title={filter ? 'Nothing matches the filter' : 'Nothing here yet'} />}
      {roots.length > 0 && (
        <ul className="run-tree card">
          {roots.map(root => <WorkRow key={root.address} {...root} actions={rowActions} />)}
        </ul>
      )}
      <Confirm question={question} onClose={close} />
    </main>
  )
}
