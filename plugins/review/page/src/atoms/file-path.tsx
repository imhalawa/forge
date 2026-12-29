import { folderPartOf, namePartOf } from '../domain/file-groups'

export const FilePath = ({ path }: { path: string }) => {
  const folder = folderPartOf(path)
  return (
    <h2 title={path}>
      {folder && <span className="path-folder">{folder}/</span>}
      <span className="path-name">{namePartOf(path)}</span>
    </h2>
  )
}
