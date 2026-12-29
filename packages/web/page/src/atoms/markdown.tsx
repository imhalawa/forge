import { lexer, type Token, type Tokens } from 'marked'
import { Fragment, type ReactNode } from 'react'

import { attachmentOf } from '../domain/attachments'
import { Attached } from './attached'

const SAFE_LINK = /^(https?:|mailto:)/iu

const all = (tokens: Token[] = []): ReactNode =>
  tokens.map((token, index) => <Fragment key={index}>{one(token)}</Fragment>)

const linked = (href: string, words: ReactNode, name: string): ReactNode => {
  const file = attachmentOf(href)
  if (file) return <Attached file={file} name={name || file} />
  return SAFE_LINK.test(href) ? <a href={href} target="_blank" rel="noreferrer">{words}</a> : words
}

const plain = (tokens: Token[]): string =>
  tokens.map(token => ('tokens' in token && token.tokens ? plain(token.tokens) : (token as Tokens.Text).text)).join('')

const listOf = ({ ordered, start, items }: Tokens.List): ReactNode => {
  const rows = items.map(({ task, tokens }, index) => (
    <li key={index} className={task ? 'task' : undefined}>{all(tokens)}</li>
  ))
  return ordered ? <ol start={start || 1}>{rows}</ol> : <ul>{rows}</ul>
}

const tableOf = ({ header, rows }: Tokens.Table): ReactNode => (
  <table>
    <thead><tr>{header.map((cell, index) => <th key={index}>{all(cell.tokens)}</th>)}</tr></thead>
    <tbody>
      {rows.map((row, line) => (
        <tr key={line}>
          {row.map((cell, index) => (
            <td key={index} data-head={plain(header[index]?.tokens ?? [])}>{all(cell.tokens)}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
)

const one = (token: Token): ReactNode => {
  const { type, tokens, text, raw, href } = token as Tokens.Generic
  switch (type) {
    case 'paragraph': return <p>{all(tokens)}</p>
    case 'heading': return <h3>{all(tokens)}</h3>
    case 'strong': return <strong>{all(tokens)}</strong>
    case 'em': return <em>{all(tokens)}</em>
    case 'del': return <del>{all(tokens)}</del>
    case 'codespan': return <code>{text}</code>
    case 'code': return <pre><code>{text}</code></pre>
    case 'blockquote': return <blockquote>{all(tokens)}</blockquote>
    case 'list': return listOf(token as Tokens.List)
    case 'table': return tableOf(token as Tokens.Table)
    case 'link': return linked(href, all(tokens), text)
    case 'image': return linked(href, text || href, text)
    case 'checkbox': return (token as Tokens.Checkbox).checked ? '☑ ' : '☐ '
    case 'br': return <br />
    case 'hr': return <hr />
    case 'space': return null
    default: return tokens ? all(tokens) : text ?? raw
  }
}

export const Markdown = ({ text }: { text: string }) => (
  <div className="markdown">{all(lexer(text, { gfm: true, breaks: true }))}</div>
)
