import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { Failed } from '../page/src/organisms/module-failed'

test('a module that fails to import says it failed to load', () => {
  const said = renderToStaticMarkup(<Failed failure="load" />)

  expect(said).toContain('This view failed to load.')
  expect(said).not.toContain('switched off')
})

test('a view that was switched off or rebuilt still says so', () => {
  expect(renderToStaticMarkup(<Failed failure="rebuilt" />)).toContain('This view was switched off or rebuilt.')
})
