export type PipelineEntry = {
  server: string
  project: string
  track?: string
  environments?: Record<string, string>
}

type NoPipeline = { none: true }
export type Pipelines = Record<string, PipelineEntry[] | PipelineEntry | NoPipeline>

export const entriesOf = (mapped: Pipelines[string] | undefined): PipelineEntry[] => {
  if (!mapped || 'none' in mapped) return []
  return Array.isArray(mapped) ? mapped : [mapped]
}
