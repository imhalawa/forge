import type { ColorRole } from '../../tokens'

export type ActionProps = { id: string; label: string; onPress: () => unknown; primary?: boolean; icon?: string; role?: ColorRole; letter?: string }
