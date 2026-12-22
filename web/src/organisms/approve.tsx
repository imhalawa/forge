import { Button, Popover, PopoverSurface, PopoverTrigger } from '@fluentui/react-components'
import { BranchRequestRegular, CheckmarkRegular } from '@fluentui/react-icons'

import type { WebFile } from '../../../types'
import { Tool } from '../atoms/tool'

const amountOf = (count: number) => (count === 1 ? '1 file' : `${count} files`)

export const Approve = ({ files, blocked, isMain, isOpen, onOpen, onApprove }: { files: WebFile[]; blocked: string; isMain: boolean; isOpen: boolean; onOpen: (isOpen: boolean) => void; onApprove: (isEverything: boolean) => void }) => {
  const staged = files.filter(file => file.staged !== 'none').length
  const isPart = staged > 0 && files.some(file => file.staged !== 'all')
  const approve = (isEverything: boolean) => { onOpen(false); onApprove(isEverything) }
  const label = blocked || 'Approve this change and open its pull request'
  return (
    <Popover open={isOpen && !blocked} onOpenChange={(_event, data) => onOpen(data.open)} positioning={{ position: 'below', align: 'end', offset: 8 }} trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button size="small" appearance={isMain ? 'primary' : 'subtle'} icon={<CheckmarkRegular />} aria-label={label} title={blocked || `${label} (a)`} disabledFocusable={blocked !== ''}>Approve</Button>
      </PopoverTrigger>
      <PopoverSurface className="approve" aria-label="Open the pull request">
        <h2>Open the pull request</h2>
        <p className="muted">The chat commits the files, runs the tests, pushes and opens it.</p>
        {isPart && <Tool icon={<BranchRequestRegular />} label="Leave the other files out of it" text={`With the ${amountOf(staged)} you staged`} isMain onPress={() => approve(false)} />}
        <Tool icon={<BranchRequestRegular />} label="Stage every file and open it" text={files.length === 1 ? 'With the file' : `With all ${amountOf(files.length)}`} isMain={!isPart} onPress={() => approve(true)} />
      </PopoverSurface>
    </Popover>
  )
}
