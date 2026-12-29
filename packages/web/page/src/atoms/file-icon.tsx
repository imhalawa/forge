import { extensionOf, fileIconOf } from '../domain/file-kind'

export const FileIcon = ({ path }: { path: string }) => (
  <img className="file-icon" width={16} height={16} alt={`${extensionOf(path) || 'plain'} file`}
    src={`data:image/svg+xml,${encodeURIComponent(fileIconOf(path))}`} />
)
