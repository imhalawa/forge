export type SectionProps = {
  id: string
  title: string
  /** An icon name (see `ICONS`); its alt, glyph and role come from `ICON_META`. */
  icon?: string
  /** Sits at the end of the header: an action, a tag, a count. */
  trailing?: any
  children?: any
}
