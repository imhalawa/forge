import { CheckmarkRegular } from '@fluentui/react-icons'
import { useEffect } from 'react'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { addressesIn, finishedParts, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'
import { type ActiveWork, type Shell, useSource } from '@imhalawa/forge-web/ui'

export const useTaskHead = (shell: Shell, task: WorkItem, part: WorkItem) => {
  const title = titleIn(task.node.label)
  const source = useSource()(task.address)
  const { url } = task.node
  const open = `Open in ${source.name}`
  const done = `${finishedParts(task)} of ${task.items.length} done`
  shell.useHeader({
    name: title,
    isNamed: true,
    marks: task.items.length > 0 ? [{ icon: <CheckmarkRegular />, text: done }] : [],
    actions: url ? [[{ id: 'open', label: open, text: open, icon: <source.Icon />, href: url }]] : [],
  })

  const [, tell] = shell.useContext<ActiveWork>('active')
  const active = JSON.stringify({
    at: task.address, address: part.address, scope: part.id, all: addressesIn(task), part: addressesIn(part),
  })
  useEffect(() => tell(JSON.parse(active) as ActiveWork), [active])
  useEffect(() => shell.title(title), [shell, title])
}
