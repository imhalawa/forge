import { Button } from '@fluentui/react-components'
import { CODE_FONT, type Failure, ProblemNotice, toFailure, type ViewProps } from '@imhalawa/forge-web/ui'
import { FitAddon, init, Terminal } from 'ghostty-web'
import { useEffect, useRef, useState } from 'react'

import { themeOf } from '../domain/terminal-theme'

const FONT_SIZE = 13

let loading: Promise<void> | undefined

type Props = { shell: ViewProps['shell']; address: string }

export const Screen = ({ shell, address }: Props) => {
  const view = useRef<HTMLDivElement>(null)
  const { colors } = shell.useTheme()
  const [problem, setProblem] = useState<Failure>()
  const [isEnded, setIsEnded] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let socket: WebSocket | undefined
    let terminal: Terminal | undefined
    let isGone = false
    setProblem(undefined)
    setIsEnded(false)

    const open = async () => {
      await (loading ??= init())
      const { url } = await shell.act<{ url: string }>('open-terminal', address)
      if (isGone || !view.current) return
      terminal = new Terminal({ fontSize: FONT_SIZE, fontFamily: CODE_FONT, theme: themeOf(colors) })
      const fit = new FitAddon()
      terminal.loadAddon(fit)
      terminal.open(view.current)
      const link = new WebSocket(url)
      socket = link
      link.binaryType = 'arraybuffer'
      const say = (words: object) => {
        if (link.readyState === WebSocket.OPEN) link.send(JSON.stringify(words))
      }
      link.onmessage = event => terminal?.write(new Uint8Array(event.data as ArrayBuffer))
      link.onclose = () => {
        if (!isGone) setIsEnded(true)
      }
      link.onopen = () => {
        terminal?.onData(data => say({ data }))
        terminal?.onResize(({ cols, rows }) => say({ cols, rows }))
        fit.fit()
        say({ cols: terminal?.cols, rows: terminal?.rows })
        fit.observeResize()
        terminal?.focus()
      }
    }
    void open().catch((error: unknown) => setProblem(toFailure(error)))

    return () => {
      isGone = true
      socket?.close()
      terminal?.dispose()
    }
  }, [address, attempt, colors])

  const isRefused = problem?.code === 'refused'
  return (
    <>
      {isRefused
        ? <p className="terminal-ended" role="status">{problem.message}</p>
        : <ProblemNotice problem={problem} />}
      {(isEnded || problem) && (
        <p className="terminal-ended" role="status">
          {isEnded && <span className="muted">The terminal closed. The agent goes on.</span>}
          <Button size="small" onClick={() => setAttempt(attempt + 1)}>{isRefused ? 'Try again' : 'Open again'}</Button>
        </p>
      )}
      <div className="terminal-view" ref={view} />
    </>
  )
}
