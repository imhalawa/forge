import { Badge, Checkbox, Combobox, Dropdown, Input, Label, MessageBar, MessageBarBody, Option, SearchBox, Tab, TabList } from '@fluentui/react-components'
import { AddRegular, CheckmarkCircleRegular, DeleteRegular, DismissCircleRegular, SaveRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { AppConfig, PipelineTrack } from '../../types'
import { Tool } from './tool'
import { useLive } from './use-live'

const EDITORS: Record<string, string> = { vscode: 'Visual Studio Code', cursor: 'Cursor', zed: 'Zed', idea: 'IntelliJ IDEA', none: 'None' }
const VENDORS: Record<string, string> = { github: 'GitHub', teamcity: 'TeamCity', jira: 'Jira', tests: 'Tests' }
const CUSTOM = 'custom'
const SHOWN = 60
const UNMAPPED = 'unmapped'
const NEW_TRACK: PipelineTrack = { server: '', project: '', environments: { testing: '', acceptance: '', production: '' } }

type Act = (action: string, body?: object) => Promise<boolean>
type Pipeline = AppConfig['pipelines'][string]

const General = ({ config, act }: { config: AppConfig; act: Act }) => {
  const saved = config.settings.editor ?? 'vscode'
  const [editor, setEditor] = useState(saved)
  const isCustom = !(editor in EDITORS)
  return (
    <div className="form">
      <div className="field"><Label size="small" id="editor-label">Editor that opens a change</Label>
        <Dropdown size="small" aria-labelledby="editor-label" value={EDITORS[editor] ?? 'Own command'} selectedOptions={[isCustom ? CUSTOM : editor]} onOptionSelect={(_event, data) => setEditor(data.optionValue === CUSTOM ? 'code {path}' : data.optionValue ?? editor)}>
          {Object.entries(EDITORS).map(([value, label]) => <Option key={value} value={value}>{label}</Option>)}
          <Option value={CUSTOM}>Own command</Option>
        </Dropdown>
        {isCustom && <Input size="small" aria-label="Command, with {path} where the folder goes" value={editor} onChange={(_event, data) => setEditor(data.value)} />}
        <Tool icon={<SaveRegular />} label="Save the editor" isMain isDisabled={editor === saved || (isCustom && !editor.includes('{path}'))} onPress={() => { void act('save-settings', { editor }) }} />
      </div>
      <div className="field"><span>Jira</span><span className="muted">{config.jiraSite ?? 'Not read yet. Forge finds it through the Jira connection of Claude.'}</span></div>
      {config.servers.map(({ server, token, isSet }) => (
        <div key={server} className="field"><span>{server}</span>
          <Badge size="large" appearance="tint" color={isSet ? 'success' : 'warning'} icon={isSet ? <CheckmarkCircleRegular /> : <DismissCircleRegular />}>{isSet ? 'Token found' : 'No token'}</Badge>
          <span className="muted">{isSet ? token : `Add ${token} under env in ~/.claude/settings.json`}</span>
        </div>
      ))}
      <div className="field"><span>Settings folder</span><span className="muted">{config.folder}</span></div>
    </div>
  )
}

const tracksOf = (pipeline: Pipeline): PipelineTrack[] => (Array.isArray(pipeline) ? pipeline : 'none' in pipeline ? [] : [pipeline])

const PipelineForm = ({ repository, pipeline, act, onDone }: { repository: string; pipeline?: Pipeline; act: Act; onDone: () => void }) => {
  const [name, setName] = useState(repository)
  const [hasNone, setHasNone] = useState(!!pipeline && 'none' in pipeline)
  const [tracks, setTracks] = useState<PipelineTrack[]>(() => { const known = pipeline ? tracksOf(pipeline) : []; return known.length ? known : [NEW_TRACK] })
  const change = (at: number, next: Partial<PipelineTrack>) => setTracks(before => before.map((track, index) => (index === at ? { ...track, ...next } : track)))
  const save = async () => {
    const cleaned = tracks.map(({ environments, ...track }) => ({ ...track, ...(environments ? { environments: Object.fromEntries(Object.entries(environments).filter(([, build]) => build.trim())) } : {}) }))
    const note = pipeline && 'none' in pipeline && pipeline.note ? { note: pipeline.note } : {}
    if (await act('save-pipeline', { repository: name.trim(), pipeline: hasNone ? { none: true, ...note } : Array.isArray(pipeline) || !pipeline || cleaned.length > 1 ? cleaned : cleaned[0] })) onDone()
  }
  return (
    <div className="form card">
      <div className="field"><Label size="small" htmlFor="repository">Repository</Label><Input id="repository" size="small" value={name} disabled={!!pipeline} onChange={(_event, data) => setName(data.value)} />
        <Checkbox label="Has no deploy to follow" checked={hasNone} onChange={(_event, data) => setHasNone(data.checked === true)} />
      </div>
      {!hasNone && tracks.map((track, at) => (
        <div key={at} className="track">
          {(['server', 'project', 'track'] as const).map(field => (
            <div key={field} className="field"><Label size="small" htmlFor={`${field}-${at}`}>{{ server: 'TeamCity server', project: 'Project', track: 'Name, when there are more' }[field]}</Label>
              <Input id={`${field}-${at}`} size="small" value={track[field] ?? ''} onChange={(_event, data) => change(at, { [field]: field === 'track' && !data.value ? undefined : data.value })} /></div>
          ))}
          {Object.entries(track.environments ?? {}).map(([environment, build]) => (
            <div key={environment} className="field"><Label size="small" htmlFor={`${environment}-${at}`}>{environment}</Label>
              <Input id={`${environment}-${at}`} size="small" value={build} onChange={(_event, data) => change(at, { environments: { ...track.environments, [environment]: data.value } })} /></div>
          ))}
          {tracks.length > 1 && <Tool icon={<DeleteRegular />} label={`Remove pipeline ${at + 1}`} onPress={() => setTracks(before => before.filter((_track, index) => index !== at))} />}
        </div>
      ))}
      <div className="bar">
        {!hasNone && <Tool icon={<AddRegular />} label="Add another pipeline of this repository" onPress={() => setTracks(before => [...before, NEW_TRACK])} />}
        <span className="push" />
        <Tool icon={<DismissCircleRegular />} label="Close without saving" onPress={onDone} />
        <Tool icon={<SaveRegular />} label="Save the pipeline" isMain isDisabled={!name.trim()} onPress={() => { void save() }} />
      </div>
    </div>
  )
}

const Pipelines = ({ config, act }: { config: AppConfig; act: Act }) => {
  const [search, setSearch] = useState('')
  const [edited, setEdited] = useState<string>()
  const [removing, setRemoving] = useState<string>()
  const wanted = search.trim().toLowerCase()
  const found = Object.entries(config.pipelines).filter(([repository, pipeline]) => `${repository} ${tracksOf(pipeline).map(track => track.project).join(' ')}`.toLowerCase().includes(wanted))
  return (
    <>
      <div className="bar">
        <SearchBox size="small" placeholder="Search repositories" aria-label="Search repositories" value={search} onChange={(_event, data) => setSearch(data.value)} />
        <span className="muted">{found.length > SHOWN ? `First ${SHOWN} of ${found.length}` : found.length === 1 ? '1 repository' : `${found.length} repositories`}</span>
        <span className="push" />
        <Tool icon={<AddRegular />} label="Add a repository" onPress={() => setEdited('')} />
      </div>
      {edited === '' && <PipelineForm repository="" act={act} onDone={() => setEdited(undefined)} />}
      <div className="data">{found.slice(0, SHOWN).map(([repository, pipeline]) => (edited === repository
        ? <PipelineForm key={repository} repository={repository} pipeline={pipeline} act={act} onDone={() => setEdited(undefined)} />
        : (
          <div key={repository} className="setting-row">
            <button type="button" className="row-button" onClick={() => setEdited(repository)}><strong>{repository}</strong><span className="muted">{'none' in pipeline ? 'No deploy to follow' : tracksOf(pipeline).map(track => track.project).join(', ')}</span></button>
            {removing === repository
              ? <><span>Remove it?</span><Tool icon={<DismissCircleRegular />} label="Keep it" onPress={() => setRemoving(undefined)} /><Tool icon={<DeleteRegular />} label={`Yes, remove ${repository}`} text="Remove" isMain onPress={() => { setRemoving(undefined); void act('save-pipeline', { repository, pipeline: null }) }} /></>
              : <Tool icon={<DeleteRegular />} label={`Remove ${repository}`} onPress={() => setRemoving(repository)} />}
          </div>
        )))}</div>
    </>
  )
}

const States = ({ config, act }: { config: AppConfig; act: Act }) => (
  <div className="form">
    <p className="muted">What each word from GitHub, TeamCity and Jira means to forge. Type a new meaning, or pick a known one.</p>
    {Object.entries(config.states).map(([vendor, fields]) => (
      <section key={vendor}><h2>{VENDORS[vendor] ?? vendor}</h2>{Object.entries(fields).map(([field, words]) => {
        const meanings = [...new Set(Object.values(words))].filter(meaning => meaning !== UNMAPPED)
        const save = (raw: string, meaning: string, next = '') => { if (next.trim() && next.trim() !== meaning) void act('save-state', { vendor, field, raw, meaning: next }) }
        return (
          <div key={field} className="states"><h3>{field}</h3>{Object.entries(words).map(([raw, meaning]) => (
            <div key={raw} className="field"><Label size="small" id={`${vendor}-${field}-${raw}`}>{raw}</Label>
              <Combobox
                key={meaning} size="small" freeform aria-labelledby={`${vendor}-${field}-${raw}`} className={meaning === UNMAPPED ? 'unmapped' : undefined} defaultValue={meaning} defaultSelectedOptions={[meaning]}
                onOptionSelect={(_event, data) => save(raw, meaning, data.optionText)} onBlur={event => save(raw, meaning, event.target.value)}
              >{meanings.map(known => <Option key={known}>{known}</Option>)}</Combobox>
              {meaning === UNMAPPED && <Badge size="medium" appearance="tint" color="warning">No meaning yet</Badge>}
            </div>
          ))}</div>
        )
      })}</section>
    ))}
  </div>
)

const SECTIONS = { general: { label: 'General', page: General }, pipelines: { label: 'Pipelines', page: Pipelines }, states: { label: 'State words', page: States } }

export const SettingsPage = ({ name }: { name?: string }) => {
  const { value: config, problem, act } = useLive<AppConfig>('config', {}, false)
  const section = name && Object.hasOwn(SECTIONS, name) ? name as keyof typeof SECTIONS : 'general'
  const { page: Section } = SECTIONS[section]
  return (
    <main className="page">
      <TabList size="small" selectedValue={section} onTabSelect={(_event, data) => { location.hash = `#/settings/${String(data.value)}` }}>{Object.entries(SECTIONS).map(([value, { label }]) => <Tab key={value} value={value}>{label}</Tab>)}</TabList>
      {problem && <MessageBar intent="error"><MessageBarBody>{problem}</MessageBarBody></MessageBar>}
      {config && <Section config={config} act={act} />}
    </main>
  )
}
