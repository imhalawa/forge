import { Fragment } from 'react'

import { Words } from '../atoms/words'

const FENCE = /^```[^\n]*\n([\s\S]*?)^```[ \t]*$/m
const HEADING = /^#{1,6} (.+)$/
const EDGE_BARS = /^\||\|$/g
const BOLD = /\*\*([^*]+)\*\*/
const LINK = /(https?:\/\/[^\s)<>`*]*[^\s)<>`*.,;:!?])/

const Inline = ({ text }: { text: string }) => <>{text.split(LINK).map((part, index) => (index % 2 ? <a key={index} href={part} target="_blank" rel="noreferrer">{part}</a> : <Words key={index} text={part} />))}</>

const Line = ({ text }: { text: string }) => {
  const heading = HEADING.exec(text)?.[1]
  if (heading) return <strong><Inline text={heading.replaceAll('**', '')} /></strong>
  return <>{text.split(BOLD).map((part, index) => (index % 2 ? <strong key={index}><Inline text={part} /></strong> : <Inline key={index} text={part} />))}</>
}

const RULE = /^[\s|:-]+$/

const Table = ({ lines }: { lines: string[] }) => {
  const [head = [], ...rows] = lines.filter(line => !RULE.test(line)).map(line => line.trim().replace(EDGE_BARS, '').split('|').map(cell => cell.trim()))
  return (
    <table>
      <thead><tr>{head.map((cell, index) => <th key={index} scope="col"><Line text={cell} /></th>)}</tr></thead>
      <tbody>{rows.map((row, at) => <tr key={at}>{row.map((cell, index) => <td key={index}><Line text={cell} /></td>)}</tr>)}</tbody>
    </table>
  )
}

const isTable = (line: string) => line.trimStart().startsWith('|')

const trimmed = (lines: string[]) => lines.join('\n').trim().split('\n')

const Prose = ({ text }: { text: string }) => {
  const blocks: { isTable: boolean; lines: string[] }[] = []
  for (const line of text.trim().split('\n')) {
    const last = blocks.at(-1)
    if (last?.isTable === isTable(line)) last.lines.push(line)
    else blocks.push({ isTable: isTable(line), lines: [line] })
  }
  return <>{blocks.map((block, index) => (block.isTable
    ? <Table key={index} lines={block.lines} />
    : <p key={index}>{trimmed(block.lines).map((line, at) => <Fragment key={at}>{at > 0 && '\n'}<Line text={line} /></Fragment>)}</p>))}</>
}

export const Markdown = ({ text }: { text: string }) => (
  <div className="markdown">{text.split(FENCE).map((part, index) => (index % 2 ? <pre key={index}>{part}</pre> : part.trim() && <Prose key={index} text={part} />))}</div>
)
