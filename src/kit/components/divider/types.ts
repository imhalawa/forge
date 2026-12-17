export type DividerProps = {
  id: string
  /** Vertical height in px (vertical only). */
  height?: number
  /** `vertical` (default) separates neighbours in a row; `horizontal` is a 1px rule across the whole width of its parent. The terminal draws only the horizontal one, as a line of `─`. */
  direction?: 'vertical' | 'horizontal'
}
