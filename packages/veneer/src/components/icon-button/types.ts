import type { ColorRole } from '../../tokens'

export type IconButtonProps = { id: string; icon: string; alt: string; glyph?: string; onPress: () => unknown; role?: ColorRole; letter?: string; badge?: string; pressed?: boolean; }
