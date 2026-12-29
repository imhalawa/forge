import type { Session } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode } from '@imhalawa/forge-sdk/work/tree-node'

import { drawingProblem } from './drawable-rows'

const holds = (words: string[], wanted: string): boolean => words.join('\n').toLowerCase().includes(wanted)

const asWanted = (text: string): string => text.trim().toLowerCase()

export const sessionsMatching = (sessions: Session[], text: string): Session[] =>
  sessions.filter(({ node, folder = '' }) => holds([node.label, node.note ?? '', folder], asWanted(text)))

export const titlesMatching = <Kind extends { title: string; hint: string }>(kinds: Kind[], text: string): Kind[] =>
  kinds.filter(({ title, hint }) => holds([title, hint], asWanted(text)))

export const isAwaited = (key: string, answeredKey: string): boolean => key !== '' && key !== answeredKey

export type Answered = { plugin: string; title: string; icon: string; answer: unknown }

export type Found = { plugin: string; title: string; icon: string; roots: DrawnNode[] }

export const foundIn = (answers: Answered[]): Found[] =>
  answers.flatMap(({ answer, ...source }) => {
    if (drawingProblem(answer)) return []
    const { roots } = answer as { roots: DrawnNode[] }
    return roots.length > 0 ? [{ ...source, roots }] : []
  })
