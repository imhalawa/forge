import type { ColorRole } from '../../tokens'

export type TreeRowProps = {
  id: string
  name: string
  /** A work-item key at the start of the title line, as a link: the key and the name are one wrapping line of text, so a wrapped line starts under the key. Dim unless `role` is given, then bold in that role (`info` is a blue, 4.5:1 on white and paper). */
  ref?: { text: string; role?: ColorRole; href: string; /** Terminal only: a button that calls this with `href`, since a terminal Link prints the URL after its text. Absent, the terminal draws a Link. */ onOpen?: (href: string) => unknown }
  /** A dim count after the name, such as the number of children. */
  count?: string
  /** Small count chips after the name: an icon and a figure each, such as 3 passed, 1 failed. */
  counts?: { icon: string; role: ColorRole; text: string; alt?: string; glyph?: string }[]
  /** Nesting level: 0, 1, 2. */
  depth: number
  /** Per ancestor level, outermost first: whether that ancestor was its parent's last child, so its line stops there. */
  last?: boolean[]
  selected: boolean
  /** Left out for a static row: the name is plain text and takes no press. */
  onSelect?: () => unknown
  /** Parents only; leaves keep the column empty so their icon sits under the parent's icon. */
  chevron?: { open: boolean; onToggle: () => unknown }
  /** Status icon before the name. */
  leading?: any
  /** A second line under the name: why it failed. */
  detail?: any
  /** Draw `detail` on the name's line, after the name, instead of under it. A narrow pane still puts it under the name. */
  detailInline?: boolean
  /** Depth 0 only: a 1px rule across the bottom of the row (after its name, count and detail) that the first child's line leaves from. Left out, nothing is drawn. */
  base?: boolean
  /** A time or count, right-aligned in a fixed column; left out when narrow. */
  meta?: string
  /** An action shown on hover, or always when pinned. */
  reveal?: { pinned: boolean; children: any }
}
