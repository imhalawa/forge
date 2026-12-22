import { Badge, Combobox, Option, SearchBox } from '@fluentui/react-components'
import { ArrowRightRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { SectionProps } from '../library/settings'

const VENDORS: Record<string, string> = { github: 'GitHub', teamcity: 'TeamCity', jira: 'Jira', tests: 'Tests' }
const UNMAPPED = 'unmapped'

type Word = { vendor: string; field: string; raw: string; meaning: string; known: string[] }

const WordRow = ({ word: { vendor, field, raw, meaning, known }, act }: { word: Word; act: SectionProps['act'] }) => {
  const [isEdited, setIsEdited] = useState(false)
  const save = (next = '') => {
    if (next.trim() && next.trim() !== meaning) void act('save-state', { vendor, field, raw, meaning: next })
    setIsEdited(false)
  }
  const isUnmapped = meaning === UNMAPPED
  return (
    <div className="word">
      <span>{raw}</span><ArrowRightRegular fontSize={16} aria-hidden="true" />
      {isEdited || isUnmapped
        ? <Combobox
            size="small" freeform autoFocus={isEdited} aria-label={`What ${raw} means`} defaultValue={isUnmapped ? '' : meaning} placeholder="Pick or type a meaning" className={isUnmapped ? 'unmapped' : undefined}
            onOptionSelect={(_event, data) => save(data.optionText)} onBlur={event => save(event.target.value)}
          >{known.map(option => <Option key={option}>{option}</Option>)}</Combobox>
        : <button type="button" className="row-button" aria-label={`Change what ${raw} means, now ${meaning}`} onClick={() => setIsEdited(true)}>{meaning}</button>}
    </div>
  )
}

export const StateWords = ({ config, act }: SectionProps) => {
  const [search, setSearch] = useState('')
  const wanted = search.trim().toLowerCase()
  const words = Object.entries(config.states).flatMap(([vendor, fields]) => Object.entries(fields).flatMap(([field, meanings]) => {
    const known = [...new Set(Object.values(meanings))].filter(meaning => meaning !== UNMAPPED)
    return Object.entries(meanings).map(([raw, meaning]): Word => ({ vendor, field, raw, meaning, known }))
  }))
  const unmapped = words.filter(word => word.meaning === UNMAPPED)
  const rows = (some: Word[]) => some.map(word => <WordRow key={`${word.vendor}:${word.field}:${word.raw}:${word.meaning}`} word={word} act={act} />)
  return (
    <>
      <div className="bar"><p className="muted">What a word from GitHub, TeamCity or Jira means to forge.</p><span className="push" />
        <SearchBox size="small" placeholder="Search words" aria-label="Search words" value={search} onChange={(_event, data) => setSearch(data.value)} /></div>
      {unmapped.length > 0 && <section className="card form"><h2 className="bar">No meaning yet<Badge size="medium" appearance="tint" color="warning">{unmapped.length}</Badge></h2><div className="words">{rows(unmapped)}</div></section>}
      {Object.keys(config.states).map(vendor => {
        const found = words.filter(word => word.vendor === vendor && word.meaning !== UNMAPPED && `${word.field} ${word.raw} ${word.meaning}`.toLowerCase().includes(wanted))
        if (found.length === 0) return null
        return (
          <details key={`${vendor}:${wanted !== ''}`} className="card" open={wanted !== ''}>
            <summary><strong>{VENDORS[vendor] ?? vendor}</strong><span className="muted">{found.length === 1 ? '1 word' : `${found.length} words`}</span></summary>
            {[...new Set(found.map(word => word.field))].map(field => <section key={field} className="form"><h3 className="muted">{field}</h3><div className="words">{rows(found.filter(word => word.field === field))}</div></section>)}
          </details>
        )
      })}
    </>
  )
}
