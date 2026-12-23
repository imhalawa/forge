export type TopListItem = { name: string; value: number }

export type TopListProps = {
  id: string
  title: string
  items: readonly TopListItem[]
  unit?: string
  alt?: string
}
