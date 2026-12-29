import { Component, type ReactNode } from 'react'

import { Empty } from '../atoms/empty'
import type { HeaderAction } from '../domain/shell'
import { ProblemNotice } from '../molecules/problem-notice'
import { PageHeader } from './page-header'

type Props = { children: ReactNode; failed?: (problem: string) => ReactNode }

const viewFailed = (problem: string) => <Empty title="This view failed">{problem}</Empty>

const headerFailed = (problem: string) => (
  <div className="page-bar">
    <ProblemNotice problem={{ code: 'header', message: `The page header failed: ${problem}` }} />
  </div>
)

export class Boundary extends Component<Props, { problem?: string }> {
  state: { problem?: string } = {}
  static getDerivedStateFromError(error: unknown) {
    return { problem: error instanceof Error ? error.message : String(error) }
  }

  render() {
    const { problem } = this.state
    const { children, failed = viewFailed } = this.props
    return problem !== undefined ? failed(problem) : children
  }
}

export const Header = ({ view, extra }: { view: string; extra?: HeaderAction }) => (
  <Boundary key={view} failed={headerFailed}><PageHeader view={view} extra={extra} /></Boundary>
)
