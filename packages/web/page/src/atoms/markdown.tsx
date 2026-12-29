import { Button } from '@fluentui/react-components'
import { CopyRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { attachmentOf } from '../domain/attachments'
import { keptBreaks, type MarkdownNode, noLineEnds, plainText } from '../domain/markdown-shape'
import { Attached } from './attached'

const SAFE_LINK = /^(https?:|mailto:)/iu

const linked = (href: string, words: ReactNode, name: string): ReactNode => {
  const file = attachmentOf(href)
  if (file) return <Attached file={file} name={name || file} />
  return SAFE_LINK.test(href) ? <a href={href} target="_blank" rel="noreferrer">{words}</a> : words
}

const heading: Components['h1'] = ({ children }) => <h3>{children}</h3>

const code: Components['pre'] = ({ children, node }) => (
  <div className="code-block">
    <Button appearance="subtle" size="small" icon={<CopyRegular />} aria-label="Copy the code" title="Copy the code"
      onClick={() => void navigator.clipboard.writeText(plainText(node as MarkdownNode))} />
    <pre>{children}</pre>
  </div>
)

const DRAWN: Components = {
  pre: code,
  h1: heading,
  h2: heading,
  h4: heading,
  h5: heading,
  h6: heading,
  a: ({ href = '', children, node }) => linked(href, children, plainText(node as MarkdownNode)),
  img: ({ src, alt = '' }) => linked(String(src ?? ''), alt || String(src ?? ''), alt),
  li: ({ children, className }) => <li className={className ? 'task' : undefined}>{children}</li>,
  input: ({ checked }) => (checked ? '☑' : '☐'),
}

const kept = (url: string) => url

export const Markdown = ({ text }: { text: string }) => (
  <div className="markdown">
    <ReactMarkdown remarkPlugins={[remarkGfm, keptBreaks]} rehypePlugins={[noLineEnds]} components={DRAWN}
      urlTransform={kept}>
      {text}
    </ReactMarkdown>
  </div>
)
