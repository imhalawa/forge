import { Link } from '@fluentui/react-components'
import { AttachRegular } from '@fluentui/react-icons'

import { isPicture } from '../domain/attachments'
import { useAttachedUrl } from '../hooks/use-attached-url'

export const Attached = ({ file, name }: { file: string; name: string }) => {
  const url = useAttachedUrl(file)
  if (url && isPicture(file)) return <img className="attached" src={url} alt={name} />
  return (
    <span className="attached with-icon">
      <AttachRegular fontSize={16} aria-hidden="true" />
      <Link as="a" href={url} download={name}>{name}</Link>
    </span>
  )
}
