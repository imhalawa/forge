import type { Tone } from '../../tokens'

export type NoticeProps = {
  id: string
  text: string
  title?: string
  tone?: Tone
}
