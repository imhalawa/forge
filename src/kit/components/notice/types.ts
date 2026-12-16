import type { Tone } from '../../tokens'

export type NoticeProps = {
  id: string
  /** What the reader needs to do or know. */
  text: string
  /** A bold lead line above the text. */
  title?: string
  /** Defaults to `info`. */
  tone?: Tone
}
