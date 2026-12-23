import { Input } from '@fluentui/react-components'
import { ArrowLeftRegular, FilterRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { act, type Failure, toFailure } from '../core-client/core-client'
import { filterTree } from '../domain/filtered-tree'
import { useAsked } from '../hooks/use-asked'
import { REVIEW_CONTRACT, reviewerIn } from '../domain/plugin-needs'
import type { DrawnNode, NodeAction } from '../domain/tree-node'
import type { PluginOverview } from '../domain/plugin'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { WorkRow } from '../organisms/work-row'

type Props = {
  title?: string
  contract?: string
  address?: string
}

const UNDER_ONE_THING = 'read-tree'

export const WorkPage = ({ title = 'Work', contract = UNDER_ONE_THING, address }: Props) => {
  const asked = { contract, address }
  const isPart = contract === UNDER_ONE_THING
  const tree = useAsked<{ roots: DrawnNode[] }>('request', asked)
  const plugins = useAsked<PluginOverview[]>('plugins.list')
  const [filter, setFilter] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const [question, setQuestion] = useState<Question>()

  const perform = async (action: NodeAction, address: string) => {
    setIsBusy(true)
    setFailure(undefined)
    try {
      await act(action.contract, address, action.input)
      await tree.reload()
    } catch (error) {
      setFailure(toFailure(error))
    } finally {
      setIsBusy(false)
    }
  }

  const press = (action: NodeAction, address: string) => {
    if (action.contract === REVIEW_CONTRACT) {
      location.hash = `#/review/${encodeURIComponent(address)}`
      return
    }
    const run = () => void perform(action, address)
    if (!action.confirm) return run()
    setQuestion({ title: action.label, text: action.confirm, yes: action.label, run })
  }

  const reviewer = reviewerIn(plugins.value ?? [])
  const rowActions = { press, isBusy, isFiltering: filter !== '', reviewer }
  const roots = filterTree(tree.value?.roots ?? [], filter)

  return (
    <main className="page">
      <div className="page-head">
        {isPart && <Tool icon={<ArrowLeftRegular />} label="All work" onPress={() => { location.hash = '#/work' }} />}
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
      <ProblemNotice problem={failure} />
      {!tree.value && !tree.problem && <Empty title="Reading" />}
      {tree.value && roots.length === 0 && <Empty title={filter ? 'Nothing matches the filter' : 'Nothing here yet'} />}
      {roots.length > 0 && (
        <ul className="run-tree card">
          {roots.map(root => <WorkRow key={root.address} {...root} actions={rowActions} />)}
        </ul>
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
