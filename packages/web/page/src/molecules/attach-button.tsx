import { AttachRegular } from '@fluentui/react-icons'
import { useRef } from 'react'

import { Tool } from '../atoms/tool'

export const AttachButton = ({ isBusy, onFiles }: { isBusy: boolean; onFiles: (files: File[]) => void }) => {
  const picker = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={picker} type="file" multiple hidden onChange={event => {
        onFiles([...event.target.files ?? []])
        event.target.value = ''
      }} />
      <Tool icon={<AttachRegular />} label={isBusy ? 'Uploading' : 'Attach a file, or paste or drop it'}
        isDisabled={isBusy} onPress={() => picker.current?.click()} />
    </>
  )
}
