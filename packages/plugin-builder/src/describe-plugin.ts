import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type { Definition } from '@imhalawa/forge-sdk/definition'
import { FORGE_VERSION } from '@imhalawa/forge-sdk/version'
import { connectionsOf, definitionsOf, undescribedEvents } from './connections'
import { fileProblems } from './file-rules'
import { type PluginFile, readPluginFiles } from './plugin-files'
import { type FullManifest, manifestProblems, readManifest } from './plugin-manifest'

export type PluginDescription = {
  manifest: FullManifest
  definitions: Definition[]
  files: PluginFile[]
}

const ENTRY = 'src/main.ts'

const entryProblems = (source: string): string[] =>
  existsSync(join(source, ENTRY))
    ? [`${ENTRY} is not allowed: Forge generates the entry file. Move this code to a job in src/jobs/.`]
    : []

export const describePlugin = async (source: string): Promise<PluginDescription> => {
  const written = readManifest(source)
  const files = await readPluginFiles(source)
  const definitions = definitionsOf(files)

  const problems = [
    ...manifestProblems(written),
    ...entryProblems(source),
    ...files.flatMap(fileProblems),
    ...undescribedEvents(source, definitions),
  ]
  if (problems.length > 0) throw new Error(`${written.id} cannot be built:\n${problems.join('\n')}`)

  const connected = connectionsOf(source, written, files, definitions)
  const minForgeVersion = written.minForgeVersion ?? FORGE_VERSION
  const manifest = { ...written, minForgeVersion, ...connected }
  return { manifest, definitions, files }
}
