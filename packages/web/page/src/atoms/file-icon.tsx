import { DocumentRegular } from '@fluentui/react-icons'

import { extensionOf, fileKind } from '../domain/file-kind'

export const FileIcon = ({ path }: { path: string }) => {
  const { mark, tone } = fileKind(path)
  return (
    <span className="file-icon" data-tone={tone} role="img" aria-label={`${extensionOf(path) || 'plain'} file`}>
      {mark ?? <DocumentRegular fontSize={16} />}
    </span>
  )
}
