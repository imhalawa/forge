import { expect, test } from 'bun:test'
import type { View } from '@imhalawa/forge-sdk/contributes'
import { renderToStaticMarkup } from 'react-dom/server'

import type { Added } from '../page/src/domain/contributions'
import { fallbackHash } from '../page/src/domain/module-views'
import { placeAt } from '../page/src/domain/place'
import { PlaceContent } from '../page/src/pages/place-content'

const home = { key: 'home:home', where: 'page', route: 'home', module: 'page/home.js' } as Added<View>
const shownFor = (page: string, views: Added<View>[] = [home]) => {
  const route = { page }
  const place = placeAt(route, views)
  const asked = { value: [], problem: undefined } as never
  return renderToStaticMarkup(<PlaceContent route={route} place={place} views={views} asked={asked} />)
}

test('an address nothing shows is said so and keeps its hash', () => {
  const place = placeAt({ page: 'widget' }, [home])

  expect(fallbackHash(place.current, true, true)).toBeUndefined()
  expect(shownFor('widget')).toContain('This page is not available')
})

test('nothing is said to be missing before the plugins are read', () => {
  const route = { page: 'widget' }
  const asked = { value: undefined, problem: undefined } as never
  const place = placeAt(route)
  const shown = renderToStaticMarkup(<PlaceContent route={route} place={place} views={[]} asked={asked} />)

  expect(shown).toContain('Loading')
})

test('only an empty route or home goes home', () => {
  expect(placeAt({ page: 'home' }).current).toBe('home')
  expect(fallbackHash(placeAt({ page: 'home' }, [home]).current, true, true)).toBeUndefined()
  expect(fallbackHash(placeAt({ page: 'home' }).current, true, false)).toBe('#/plugins')
})
