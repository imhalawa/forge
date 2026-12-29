import { type ClipboardEvent, type DragEvent, useState } from 'react'

import { toFailure, upload } from '../core-client/core-client'
import { markdownFor } from '../domain/attachments'

export const useAttach = (append: (markdown: string) => void) => {
  const [pending, setPending] = useState(0)
  const [problem, setProblem] = useState<string>()

  const attach = async (files: File[]) => {
    if (files.length === 0) return
    setPending(before => before + 1)
    setProblem(undefined)
    try {
      for (const file of files) append(markdownFor(file.name, (await upload(file)).path))
    } catch (error) {
      setProblem(toFailure(error).message)
    } finally {
      setPending(before => before - 1)
    }
  }
  const take = (event: ClipboardEvent | DragEvent, files: FileList) => {
    if (files.length === 0) return
    event.preventDefault()
    event.stopPropagation()
    void attach([...files])
  }

  return {
    attach,
    problem,
    isAttaching: pending > 0,
    drops: {
      onPaste: (event: ClipboardEvent) => take(event, event.clipboardData.files),
      onDrop: (event: DragEvent) => take(event, event.dataTransfer.files),
      onDragOver: (event: DragEvent) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault()
      },
    },
  }
}
