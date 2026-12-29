import { host } from '../domain/shell-stores'
import { useAdded } from '../hooks/use-page-views'
import { SectionBody } from './view-section'

export const Widget = ({ id }: { id: string }) => {
  const view = useAdded().widgets.find(one => one.key === id)
  return view ? <SectionBody view={view} current="home" empty={[]} onChat={host.talk!} /> : null
}
