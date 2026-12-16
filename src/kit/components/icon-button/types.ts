import type { ColorRole } from '../../tokens'

export type IconButtonProps = { id: string; icon: string; alt: string; onPress: () => unknown; role?: ColorRole; letter?: string; badge?: string; /** A toggle: on is an `accent` outline and ink, off is borderless. */ pressed?: boolean; }
