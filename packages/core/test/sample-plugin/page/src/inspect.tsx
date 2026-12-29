import { Button } from '@fluentui/react-components'
import { useState } from 'react'

export default ({ shell, address }) => {
  const notes = shell.useAsk('list-notes', address)
  const [count, setCount] = shell.useKept('count', 0)
  const [picked, pick] = shell.useContext('notes:picked')
  const layout = shell.useLayout()
  const [said, say] = useState('nothing yet')

  shell.useHeader({
    name: 'Inspect',
    about: `Layout ${layout}`,
    progress: { value: 1, max: 2, text: '1 of 2' },
    marks: [{ icon: <span aria-hidden="true">*</span>, text: 'marked' }],
    actions: [
      [{ id: 'full', label: 'Full page', icon: <span>F</span>, press: () => shell.layout('full') }],
      [{
        id: 'view', label: 'View', icon: <span>V</span>,
        items: [{ id: 'back', label: 'Page', icon: <span>P</span>, press: () => shell.layout('page') }],
      }],
    ],
  })
  shell.title(`Inspect ${address ?? 'notes'}`)
  shell.unsaved(() => count > 0)

  const ask = () => shell.confirm({ title: 'A question', text: 'Say yes?', yes: 'Yes', other: 'Other' })
    .then(given => say(given ?? 'cancelled'))

  return (
    <div>
      <p>{notes.problem ? notes.problem.message : `Read ${JSON.stringify(notes.value)?.length ?? 0} letters`}</p>
      <Button onClick={() => setCount(count + 1)}>Kept {count}</Button>
      <Button onClick={() => pick('one')}>Picked {picked ?? 'none'}</Button>
      <Button onClick={() => shell.act('add-note', 'notes:all').then(notes.reload)}>Add a note</Button>
      <Button onClick={ask}>Ask: {said}</Button>
    </div>
  )
}
