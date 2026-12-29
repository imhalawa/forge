import { useEffect, useSyncExternalStore } from 'react'

import { hasUnsaved, questions } from '../domain/shell-stores'
import { Confirm } from '../molecules/confirm'

export const ShellHost = () => {
  const asking = useSyncExternalStore(questions.subscribe, () => questions.all()[0])

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault()
    }
    addEventListener('beforeunload', onLeave)
    return () => removeEventListener('beforeunload', onLeave)
  }, [])

  return (
    <Confirm onClose={() => asking?.answer()} question={asking && {
      title: asking.title,
      text: asking.text,
      yes: asking.yes,
      run: () => asking.answer('yes'),
      other: asking.other ? { label: asking.other, run: () => asking.answer('other') } : undefined,
    }} />
  )
}
