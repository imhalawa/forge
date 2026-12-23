import { Input } from '@fluentui/react-components'
import { ArrowLeftRegular, FilterRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { act, type Failure, toFailure } from '../core-client/core-client'
import { drawingProblem } from '../domain/drawable-rows'
import { filterTree } from '../domain/filtered-tree'
import { useAsked } from '../hooks/use-asked'
import { REVIEW_QUERY, reviewerIn } from '../domain/plugin-needs'
import type { DrawnNode, NodeAction } from '../domain/tree-node'
import type { PluginOverview } from '../domain/plugin'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { WorkRow } from '../organisms/work-row'

type Props = {
  title?: string
  query?: string
  address?: string
}

const UNDER_ONE_THING = 'read-tree'

const unreadable = (answer: unknown): Failure | undefined => {
  const problem = drawingProblem(answer)
  return problem ? { code: 'invalid-answer', message: `This page cannot be drawn. ${problem}` } : undefined
}

export const WorkPage = ({ title = 'Work', query = UNDER_ONE_THING, address }: Props) => {
  const asked = { name: query, address }
  const isPart = query === UNDER_ONE_THING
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
      await act(action.request, address, action.input)
      await tree.reload()
    } catch (error) {
      setFailure(toFailure(error))
    } finally {
      setIsBusy(false)
    }
  }

  const press = (action: NodeAction, address: string) => {
    if (action.request === REVIEW_QUERY) {
      location.hash = `#/review/${encodeURIComponent(address)}`
      return
    }
    const run = () => void perform(action, address)
    if (!action.confirm) return run()
    setQuestion({ title: action.label, text: action.confirm, yes: action.label, run })
  }

  const reviewer = reviewerIn(plugins.value ?? [])
  const rowActions = { press, isBusy, isFiltering: filter !== '', reviewer }
  const undrawable = tree.value && unreadable(tree.value)
  const isRead = tree.value !== undefined && !undrawable
  const roots = filterTree(isRead ? tree.value!.roots : [], filter)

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
      <ProblemNotice problem={undrawable} />
      <ProblemNotice problem={failure} />
      {!tree.value && !tree.problem && <Empty title="Reading" />}
      {isRead && roots.length === 0 && <Empty title={filter ? 'Nothing matches the filter' : 'Nothing here yet'} />}
      {roots.length > 0 && (
        <ul className="run-tree card">
          {roots.map(root => <WorkRow key={root.address} {...root} actions={rowActions} />)}
        </ul>
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
