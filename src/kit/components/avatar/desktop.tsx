import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { AvatarProps } from './types'

const SIZE = 18
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const WORDS = { approved: 'approved', changes: 'requested changes', pending: 'review pending' }

/** An 18px outline circle with the login's first letter in the text color. A review adds a solid badge at the lower right, white check or cross on the tone, so the state also differs by shape. */
export function desktop(k: Surface, p: AvatarProps) {
  const { ink } = k.tokens
  const letter = (p.login.trim()[0] ?? '?').toUpperCase().replace(/[&<>"]/g, '?')
  const badge = p.review === 'approved'
    ? `<circle cx="14.5" cy="14.5" r="4" fill="${ink.success}" stroke="#FFFFFF"/><path d="M12.7 14.6l1.2 1.2 2.2-2.4" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`
    : p.review === 'changes'
      ? `<circle cx="14.5" cy="14.5" r="4" fill="${ink.danger}" stroke="#FFFFFF"/><path d="M13 13l3 3M16 13l-3 3" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/>`
      : ''
  const picture = p.picture
    ? `<clipPath id="c"><circle cx="9" cy="9" r="7.4"/></clipPath><image href="${esc(p.picture)}" x="1.600" y="1.600" width="14.800" height="14.800" preserveAspectRatio="xMidYMid slice" clip-path="url(#c)"/>`
    : ''
  return Shape(k, {
    id: `avatar:${p.id}`, width: SIZE, height: SIZE,
    alt: `${p.login}${p.review ? `, ${WORDS[p.review]}` : ''}`,
    markup: `<circle cx="9" cy="9" r="8" fill="none" stroke="${ink.borderStrong}" stroke-width="1.2"/>`
      + `<text x="9" y="13.2" text-anchor="middle" font-family="sans-serif" font-size="13" fill="${ink.text}">${letter}</text>${picture}${badge}`,
  })
}
