import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { FilePath } from '../page/src/atoms/file-path'

test('a file header cuts the folder apart from the name and keeps the full path', () => {
  const header = renderToStaticMarkup(<FilePath path="src/Acme.Api/widget.json" />)

  expect(header).toContain('title="src/Acme.Api/widget.json"')
  expect(header).toContain('class="path-folder">src/Acme.Api/<')
  expect(header).toContain('class="path-name">widget.json<')
})
