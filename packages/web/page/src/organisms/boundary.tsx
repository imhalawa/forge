import { Component, type ReactNode } from 'react'

import { Empty } from '../atoms/empty'
import type { HeaderAction } from '../domain/shell'
import { PageHeader } from './page-header'

export class Boundary extends Component<{ children: ReactNode }, { problem?: string }> {
  state: { problem?: string } = {}
  static getDerivedStateFromError(error: unknown) {
    return { problem: error instanceof Error ? error.message : String(error) }
  }

  render() {
    const { problem } = this.state
    return problem !== undefined ? <Empty title="This view failed">{problem}</Empty> : this.props.children
  }
}

export const Header = ({ view, extra }: { view: string; extra?: HeaderAction }) => (
  <Boundary key={view}><PageHeader view={view} extra={extra} /></Boundary>
)
