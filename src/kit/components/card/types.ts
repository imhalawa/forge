import type { Tone } from '../../tokens'

/** An action with an `icon` is the icon alone on desktop; the label is its name (and the terminal's text). The first action, or the one marked `primary`, is the primary one. */
export type CardAction = { id: string; label: string; onPress: () => unknown; primary?: boolean; icon?: string }
/** How many buildables (projects, crates, packages, tests) ended in a tone: an icon and a number, never a sentence. */
export type CardCount = { tone: Tone; count: number }
/** One thing that broke: its rule id (`CS0246`, `TS2304`, `E0425`), where (`Parser.cs:42`), and what. */
export type CardIssue = { id: string; code: string; where?: string; message: string }
export type CardProps = { id: string; title: string; counts?: CardCount[]; issues?: CardIssue[]; tone?: Tone; actions?: CardAction[] }
