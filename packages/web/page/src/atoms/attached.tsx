import { AttachRegular } from '@fluentui/react-icons'

import { isPicture } from '../domain/attachments'
import { useAttachedUrl } from '../hooks/use-attached-url'

export const Attached = ({ file, name }: { file: string; name: string }) => {
  const url = useAttachedUrl(file)
  if (url && isPicture(file)) return <img className="attached" src={url} alt={name} />
  return (
    <a className="attached with-icon" href={url} download={name}>
      <AttachRegular fontSize={16} aria-hidden="true" />{name}
    </a>
  )
}
