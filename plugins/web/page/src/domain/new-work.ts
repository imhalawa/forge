import type { PluginOverview } from './plugin'

export type NewWorkField = { name: string; label: string; hint: string; isLong?: boolean; isOptional?: boolean }

export type NewWork = {
  command: string
  title: string
  hint: string
  yes: string
  fields: NewWorkField[]
}

const KINDS: NewWork[] = [
  {
    command: 'start-session',
    title: 'Ask an agent something',
    hint: 'It works in a folder you choose',
    yes: 'Start the agent',
    fields: [
      { name: 'title', label: 'Name', hint: 'How you find this chat again' },
      { name: 'folder', label: 'Folder', hint: 'The full path, such as /Users/sam/acme-api' },
      { name: 'brief', label: 'What should it do?', hint: 'The agent reads this first', isLong: true },
    ],
  },
  {
    command: 'create-ticket',
    title: 'Create a ticket',
    hint: 'It appears in your ticket tool right away',
    yes: 'Create the ticket',
    fields: [
      { name: 'title', label: 'Title', hint: 'What has to be done' },
      { name: 'project', label: 'Project', hint: 'The letters before the number, such as ACME' },
      { name: 'text', label: 'Description', hint: 'You can leave this empty', isLong: true, isOptional: true },
      { name: 'parent', label: 'Inside ticket', hint: 'Such as ACME-41, or empty', isOptional: true },
    ],
  },
]

export const newWorkFrom = (plugins: PluginOverview[]): (NewWork & { from: string; icon?: string })[] =>
  KINDS.flatMap(kind => {
    const offers = ({ state, manifest }: PluginOverview) =>
      state === 'running' && manifest?.offers.includes(kind.command) === true
    const plugin = plugins.find(offers)
    return plugin ? [{ ...kind, from: plugin.name, icon: plugin.manifest?.icon }] : []
  })

export const missingIn = ({ fields }: NewWork, given: Record<string, string>): string[] =>
  fields.filter(({ name, isOptional }) => !isOptional && !given[name]?.trim()).map(({ label }) => label)

export const filledIn = (given: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(given).filter(([, value]) => value.trim()))
