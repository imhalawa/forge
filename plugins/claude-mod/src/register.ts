import type { Register } from 'claude-code'

import { makeKit } from '../kit'
import { openLink, openWeb, runAction } from './pane/node-actions'
import { pane } from './pane/pane'
import { followEvents, readTree } from './pane/follow-core'
import { state } from './pane/pane-state'

const PANE = 'forge-mod'
const COMMAND = 'forge-pane'
const POLL_MILLISECONDS = 3_000

let stopPolling: (() => void) | undefined

export const register: Register = on => {
  on('session.start', async ($, event, next) => {
    await $.command.register({ name: COMMAND, description: 'Open the Forge tree beside the chat.' })
    return next(event)
  })

  on('command.run', { command: COMMAND }, async $ => {
    const opened = await $.ui.open({ id: PANE, title: 'Forge' })
    void readTree($)
    return { text: opened.isPlaced === false ? 'The Forge pane will appear when the window is wide '
      + 'enough.' : 'Forge pane opened.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, ($, event) => {
    if (!stopPolling) {
      const timer = $.clock.every(POLL_MILLISECONDS, () => {
        void $.ui.panes().then(panes => {
          if (panes.some(shown => shown.id === PANE)) return followEvents($)
          stopPolling?.()
          stopPolling = undefined
        })
      })
      stopPolling = () => timer.cancel()
      void readTree($)
    }

    const kit = makeKit($.ui.resolve(event), event.surface, { columns: event.props.bodyColumns })
    return pane(kit, state, {
      toggle: (id, isOpen) => {
        state.folds[id] = !isOpen
        $.ui.invalidate('ui.render')
      },
      act: (address, action) => runAction($, address, action),
      openLink: url => openLink($, url),
      openWeb: about => openWeb($, about),
    })
  })
}
