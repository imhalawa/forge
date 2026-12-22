import { type CSSProperties, type ReactNode, useState } from 'react'

import { Resizer } from '../molecules/resizer'

type Pane = 'list' | 'aside'
type Props = { label: string; list: ReactNode; children: ReactNode; aside?: ReactNode; isChosen: boolean; isFull?: boolean }

const usePane = (page: string, pane: Pane): [number | undefined, (size: number | undefined) => void] => {
  const key = `forge-pane:${page}:${pane}`
  const [size, setSize] = useState(() => Number(localStorage.getItem(key)) || undefined)
  return [size, next => {
    if (next === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, String(next))
    setSize(next)
  }]
}

export const Columns = ({ label, list, children, aside, isChosen, isFull }: Props) => {
  const [listSize, setListSize] = usePane(label, 'list')
  const [asideSize, setAsideSize] = usePane(label, 'aside')
  const sizes = { ...(listSize && { '--list': `${listSize}px` }), ...(asideSize && { '--aside': `${asideSize}px` }) } as CSSProperties
  return (
    <div className={`columns ${isChosen ? 'chosen' : ''} ${aside ? 'with-aside' : ''} ${isFull ? 'full' : ''}`} style={sizes}>
      <nav aria-label={label}>{list}</nav>
      <Resizer label="Resize the list" pane="before" size={listSize} onSize={setListSize} />
      <main>{children}</main>
      {aside && <Resizer label="Resize the chat" pane="after" size={asideSize} onSize={setAsideSize} />}
      {aside && <aside>{aside}</aside>}
    </div>
  )
}
