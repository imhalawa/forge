import { MessageBar, MessageBarBody, SearchBox } from '@fluentui/react-components'
import { ArrowLeftRegular, ArrowRightRegular, ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { AppTable } from '../../types'
import { Tool } from './tool'
import { useLive } from './use-live'

const SHOWN = 120

const readable = (value: string | number | null): string => {
  if (typeof value !== 'string') return value === null ? '' : String(value)
  try { return JSON.stringify(JSON.parse(value), null, 2) } catch { return value }
}

const Row = ({ row, columns }: { row: AppTable['rows'][number]; columns: string[] }) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="data-row">
      <Tool icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />} label={isOpen ? 'Show less' : 'Show the whole row'} onPress={() => setIsOpen(!isOpen)} />
      <dl className={isOpen ? 'open' : undefined}>{columns.filter(column => isOpen || (row[column] ?? '') !== '').map(column => {
        const text = String(row[column] ?? '')
        return <div key={column}><dt>{column}</dt><dd>{isOpen ? <pre>{readable(row[column] ?? null)}</pre> : text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text}</dd></div>
      })}</dl>
    </div>
  )
}

const Rows = ({ name }: { name: string }) => {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const { value: table, problem } = useLive<AppTable>('table', { table: name, search, offset })
  return (
    <div className="body">
      <nav aria-label="Tables">{table?.tables.map(({ name: other, count }) => (
        <a key={other} className="nav-row" href={`#/data/${other}`} aria-current={other === name ? 'page' : undefined}><span className="nav-head">{other}<span className="push" /><span className="muted">{count}</span></span></a>
      ))}</nav>
      <main>
        <div className="bar">
          <SearchBox size="small" placeholder={`Search ${name}`} aria-label={`Search ${name}`} value={search} onChange={(_event, data) => { setSearch(data.value); setOffset(0) }} />
          <span className="push" />
          {table && <span className="muted">{table.count === 0 ? 'No rows' : `${table.offset + 1} to ${table.offset + table.rows.length} of ${table.count}`}</span>}
          <Tool icon={<ArrowLeftRegular />} label="Newer rows" isDisabled={offset === 0} onPress={() => setOffset(Math.max(0, offset - (table?.pageSize ?? 0)))} />
          <Tool icon={<ArrowRightRegular />} label="Older rows" isDisabled={!table || offset + table.rows.length >= table.count} onPress={() => setOffset(offset + (table?.pageSize ?? 0))} />
        </div>
        {problem && <MessageBar intent="error"><MessageBarBody>{problem}</MessageBarBody></MessageBar>}
        <div className="data">{table?.rows.map((row, index) => <Row key={String(row.id ?? row.key ?? index)} row={row} columns={table.columns} />)}</div>
      </main>
    </div>
  )
}

export const DataPage = ({ name = 'runs' }: { name?: string }) => <Rows key={name} name={name} />
