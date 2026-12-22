import { Dropdown, Option, SearchBox } from '@fluentui/react-components'
import { ArrowLeftRegular, ArrowRightRegular, ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { AppTable } from '../../../types'
import { fullTime } from '../atoms/time'
import { Tool } from '../atoms/tool'
import { useLive } from '../library/use-live'
import { Notice } from '../molecules/notice'

const OLDEST_TIME = 1_000_000_000
const NEWEST_TIME = 10_000_000_000
const SHOWN = 80

type Cell = AppTable['rows'][number][string]

const nested = (value: Cell): object | undefined => {
  if (typeof value !== 'string' || !(value.startsWith('{') || value.startsWith('['))) return undefined
  try { return JSON.parse(value) as object } catch { return undefined }
}
const plain = (value: Cell): string => (typeof value === 'number' && value > OLDEST_TIME && value < NEWEST_TIME ? fullTime(value) : String(value ?? ''))
const words = (column: string) => column.replaceAll('_', ' ')

const Row = ({ row, columns }: { row: AppTable['rows'][number]; columns: string[] }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [first = '', ...others] = columns.filter(column => (row[column] ?? '') !== '' && !nested(row[column] ?? null))
  const name = plain(row[first] ?? null)
  return (
    <div className="stored">
      <div className="bar">
        <Tool icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />} label={isOpen ? `Hide ${name}` : `Show ${name}`} onPress={() => setIsOpen(!isOpen)} />
        <strong className="one-line">{name}</strong>
        {!isOpen && <span className="one-line muted">{others.map(column => `${words(column)}: ${plain(row[column] ?? null).slice(0, SHOWN)}`).join('   ')}</span>}
      </div>
      {isOpen && <dl>{columns.map(column => { const value = nested(row[column] ?? null); return <div key={column}><dt>{words(column)}</dt><dd>{value ? <pre>{JSON.stringify(value, null, 2)}</pre> : plain(row[column] ?? null) || 'Empty'}</dd></div> })}</dl>}
    </div>
  )
}

export const StoredData = () => {
  const [name, setName] = useState('runs')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const { value: table, problem } = useLive<AppTable>('table', { table: name, search, offset })
  const last = offset + (table?.rows.length ?? 0)
  return (
    <>
      <div className="bar">
        <Dropdown size="small" aria-label="Table" value={words(name)} selectedOptions={[name]} onOptionSelect={(_event, data) => { setName(data.optionValue ?? name); setOffset(0) }}>
          {(table?.tables ?? [{ name, count: 0 }]).map(other => <Option key={other.name} value={other.name} text={words(other.name)}>{words(other.name)}<span className="push" /><span className="muted">{other.count}</span></Option>)}
        </Dropdown>
        <SearchBox size="small" placeholder="Search" aria-label={`Search ${words(name)}`} value={search} onChange={(_event, data) => { setSearch(data.value); setOffset(0) }} />
        <span className="push" />
        {table && <span className="muted">{table.count === 0 ? 'No rows' : `${offset + 1} to ${last} of ${table.count}`}</span>}
        <Tool icon={<ArrowLeftRegular />} label="Newer rows" isDisabled={offset === 0} onPress={() => setOffset(Math.max(0, offset - (table?.pageSize ?? 0)))} />
        <Tool icon={<ArrowRightRegular />} label="Older rows" isDisabled={!table || last >= table.count} onPress={() => setOffset(offset + (table?.pageSize ?? 0))} />
      </div>
      <Notice text={problem} />
      {table && table.rows.length > 0 && <div className="card rows">{table.rows.map((row, index) => <Row key={`${name}:${String(row.id ?? row.key ?? row.session ?? index)}`} row={row} columns={table.columns} />)}</div>}
    </>
  )
}
