import { Checkbox, Input, Label, SearchBox } from '@fluentui/react-components'
import { AddRegular, DeleteRegular, DismissCircleRegular, SaveRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { AppConfig, PipelineTrack } from '../../../types'
import { Tool } from '../atoms/tool'
import type { Act, SectionProps } from '../library/settings'

const SHOWN = 30
const NEW_TRACK: PipelineTrack = { server: '', project: '', environments: { testing: '', acceptance: '', production: '' } }

type Pipeline = AppConfig['pipelines'][string]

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
    <div className="form">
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

export const Pipelines = ({ config, act }: SectionProps) => {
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
      {edited === '' && <div className="card"><PipelineForm repository="" act={act} onDone={() => setEdited(undefined)} /></div>}
      <div className="card rows">{found.slice(0, SHOWN).map(([repository, pipeline]) => (edited === repository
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
