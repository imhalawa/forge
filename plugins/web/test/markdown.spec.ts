import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Markdown } from '../page/src/atoms/markdown'

const drawn = (text: string) => renderToStaticMarkup(createElement(Markdown, { text }))

test('draws what an agent writes', () => {
  const html = drawn('**Found**\n\n- one `code`\n  - two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\nx < y\n```')

  expect(html).toContain('<strong>Found</strong>')
  expect(html).toContain('<li>one <code>code</code><ul><li>two</li></ul></li>')
  expect(html).toContain('<td data-head="a">1</td>')
  expect(html).toContain('<pre><code>x &lt; y</code></pre>')
})

test('never turns what an agent writes into HTML or a script link', () => {
  const html = drawn('<img src=x onerror=alert(1)> [run](javascript:alert(1)) ![pic](https://acme.example/a.png)')

  expect(html).not.toContain('<img')
  expect(html).not.toContain('href="javascript')
  expect(html).toContain('<a href="https://acme.example/a.png" target="_blank" rel="noreferrer">pic</a>')
})
