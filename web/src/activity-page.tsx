import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components'

import type { AppOverview } from '../../types'

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const ActivityPage = ({ overview }: { overview: AppOverview }) => (
  <main className="page">
    <h2>Open chats</h2>
    {overview.sessions.length === 0 ? <p className="muted">No Claude chat with forge is open.</p> : (
      <Table size="small" aria-label="Open chats">
        <TableHeader><TableRow><TableHeaderCell>Ticket</TableHeaderCell><TableHeaderCell>Folder</TableHeaderCell><TableHeaderCell>Branch</TableHeaderCell></TableRow></TableHeader>
        <TableBody>{overview.sessions.map(session => (
          <TableRow key={session.id}><TableCell>{session.ticket ?? 'None'}</TableCell><TableCell>{session.cwd}</TableCell><TableCell>{session.branch ?? 'None'}</TableCell></TableRow>
        ))}</TableBody>
      </Table>
    )}
    <h2>What happened</h2>
    {overview.events.length === 0 ? <p className="muted">Nothing yet.</p> : (
      <Table size="small" aria-label="What happened">
        <TableHeader><TableRow><TableHeaderCell className="narrow">When</TableHeaderCell><TableHeaderCell className="narrow">Run</TableHeaderCell><TableHeaderCell>What</TableHeaderCell></TableRow></TableHeader>
        <TableBody>{overview.events.map(event => (
          <TableRow key={event.id}><TableCell className="narrow">{when(event.ts)}</TableCell><TableCell className="narrow"><a href={`#/runs/${encodeURIComponent(event.run)}`}>{event.run}</a></TableCell><TableCell>{event.text}</TableCell></TableRow>
        ))}</TableBody>
      </Table>
    )}
  </main>
)
