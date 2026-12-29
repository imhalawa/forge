import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Notes that wait for you.'
export const output = fields({
  needs: list(fields({ address: text, title: text, why: text, actions: list(fields({ label: text, command: text })) })),
})

export default () => ({
  needs: [{
    address: 'notes:1',
    title: 'Read the Widget note',
    why: 'It is new',
    actions: [{ label: 'Add a note', command: 'add-note' }],
  }],
})
