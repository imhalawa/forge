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

test('a page header fails on its own, and anew for another view', () => {
  const header = Header({ view: 'acme:all' })

  expect(header.type).toBe(Boundary)
  expect(header.key).toBe('acme:all')
})
