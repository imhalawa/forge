import { DismissRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'

export const PaneClose = ({ name, onClose }: { name: string; onClose?: () => void }) => onClose
  && <IconButton icon={<DismissRegular fontSize={16} />} label={`Close ${name}`} onPress={onClose} />
