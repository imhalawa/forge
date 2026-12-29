import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { Boundary, Header } from '../page/src/organisms/boundary'

const failed = (error: unknown) => {
  const boundary = new Boundary({ children: <p>view</p> })
  boundary.state = Boundary.getDerivedStateFromError(error)
  return renderToStaticMarkup(<>{boundary.render()}</>)
}

test('a failure is shown, also when its error says nothing', () => {
  expect(failed(new Error('broke'))).toContain('broke')
  expect(failed(new Error(''))).toContain('This view failed')
})

test('a failed header takes one line and leaves the view its room', () => {
  const { failed: said } = Header({ view: 'acme:all' }).props
  const shown = renderToStaticMarkup(<>{said!('broke')}</>)

  expect(shown).toContain('The page header failed: broke')
  expect(shown).toStartWith('<div class="page-bar">')
  expect(shown).not.toContain('This view failed')
})

test('a page header fails on its own, and anew for another view', () => {
  const header = Header({ view: 'acme:all' })

  expect(header.type).toBe(Boundary)
  expect(header.key).toBe('acme:all')
})
