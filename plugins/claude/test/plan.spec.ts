import { expect, test } from 'bun:test'

import { conversationIn } from '../src/domain/conversation'

const call = (input: object) => JSON.stringify({
  type: 'assistant', message: { content: [{ type: 'tool_use', id: 'one', name: 'ExitPlanMode', input }] },
})
const result = (isError: boolean, outcome?: object) => JSON.stringify({
  type: 'user', toolUseResult: outcome,
  message: { content: [{ type: 'tool_result', tool_use_id: 'one', is_error: isError, content: 'x' }] },
})

test('the plan of a session is part of its chat, before and after it is answered', () => {
  const [waiting] = conversationIn([call({ plan: '# Add colours' })]).items
  expect(waiting).toMatchObject({ plannedText: '# Add colours' })
  expect(waiting!.isDone).toBeUndefined()

  const [sentBack] = conversationIn([call({ plan: '# Add colours' }), result(true)]).items
  expect(sentBack).toMatchObject({ plannedText: '# Add colours', isError: true })

  const [approved] = conversationIn([call({}), result(false, { plan: '# Read from the file' })]).items
  expect(approved).toMatchObject({ plannedText: '# Read from the file', isError: false })
})
