import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type WrittenManifest = {
  id: string
  runsIn?: string
  minForgeVersion?: string
  asks?: string[]
  listensTo?: string[]
  [field: string]: unknown
}

export type FullManifest = WrittenManifest & {
  minForgeVersion: string
  offers: string[]
  sends?: string[]
  agentTools?: string[]
  answersForOthers?: Record<string, string[]>
  skills?: string
}

const WORKED_OUT = ['offers', 'sends', 'agentTools', 'answersForOthers', 'skills']

export const readManifest = (source: string): WrittenManifest => {
  const text = readFileSync(join(source, 'manifest.json'), 'utf8')
  return JSON.parse(text) as WrittenManifest
}

export const manifestProblems = (written: WrittenManifest): string[] => {
  const needless = WORKED_OUT.filter(field => field in written)
  return needless.map(field => `manifest.json: "${field}" is worked out from the files, so remove it`)
}
