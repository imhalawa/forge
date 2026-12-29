import type { Answered, Core } from '@imhalawa/forge-sdk'
import { problemsOf } from '@imhalawa/forge-sdk/json-schema'

import type { Row, ShownNode } from '../domain/drawn-tree'
import { extraRows, treeNode } from '../domain/tree-shapes'

const BATCH_SIZE = 200
const COLLECTION = 'nodes'
const SLOW_CODES = ['timeout', 'unavailable']

type Extra = { rows: Row[]; label?: string }

const batchesOf = (addresses: string[]): string[][] => {
  const count = Math.ceil(addresses.length / BATCH_SIZE)
  return Array.from({ length: count }, (_, index) => addresses.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE))
}

const askNodes = async (core: Core, addresses: string[]): Promise<Answered<Row>[]> => {
  const batches = batchesOf(addresses)
  const answers = await Promise.all(batches.map(batch => core.requestMany<Row>('read-tree-node', batch)))
  return answers.flat()
}

const askExtraRows = async (core: Core, addresses: string[]): Promise<Answered<Extra>[]> => {
  const batches = batchesOf(addresses)
  const answers = await Promise.all(
    batches.map(batch => core.requestEveryone<Extra>('read-tree-rows', batch).catch(() => [])),
  )
  return answers.flat()
}

const unreadable = (label: string, problem: string): Row => ({
  label,
  tone: 'attention',
  note: `Could not show this row: ${problem}`,
})

const nodeIn = ({ address = '', value }: Answered<Row>): Row | undefined => {
  if (!value) return undefined
  const [problem] = problemsOf(value, treeNode)
  return problem ? unreadable(address, problem) : value
}

const rowsIn = ({ by = '', value }: Answered<Extra>): Row[] => {
  if (!value) return []
  const [problem] = problemsOf(value, extraRows)
  return problem ? [unreadable(`Rows from ${by}`, problem)] : value.rows
}

export const readNodes = async (core: Core, addresses: string[]): Promise<Map<string, ShownNode>> => {
  const [answers, extraAnswers, documents] = await Promise.all([
    askNodes(core, addresses),
    askExtraRows(core, addresses),
    core.list<Row>(COLLECTION),
  ])
  const lastGood = new Map(documents.map(document => [document.key, document.value]))
  const byAddress = new Map(answers.map(answered => [answered.address, answered]))
  const changed: { collection: string; key: string; value: Row }[] = []
  const shownNodes = new Map<string, ShownNode>()

  for (const address of addresses) {
    const answered = byAddress.get(address)
    const fresh = answered && nodeIn(answered)
    const old = lastGood.get(address)
    const isSlow = SLOW_CODES.includes(answered?.problem?.code ?? '')

    if (fresh && JSON.stringify(fresh) !== JSON.stringify(old)) {
      changed.push({ collection: COLLECTION, key: address, value: fresh })
    }

    if (fresh) shownNodes.set(address, { node: fresh })
    else if (old && isSlow) shownNodes.set(address, { node: old, isOld: true })
    else shownNodes.set(address, { node: { label: address } })
  }

  for (const { address = '', value } of extraAnswers) {
    const shown = shownNodes.get(address)
    const isNameless = shown?.node.label === address
    const isNamed = value && value.label && problemsOf(value, extraRows).length === 0
    if (shown && isNameless && isNamed) {
      shownNodes.set(address, { ...shown, node: { ...shown.node, label: value.label! } })
    }
  }

  for (const answered of extraAnswers) {
    const { address = '' } = answered
    const shown = shownNodes.get(address)
    const added = rowsIn(answered)
    if (!shown || added.length === 0) continue
    const rows = [...(shown.node.rows ?? []), ...added]
    shownNodes.set(address, { ...shown, node: { ...shown.node, rows } })
  }

  if (changed.length > 0) await core.commit({ writes: changed })
  return shownNodes
}
