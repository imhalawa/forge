import { Plugin } from '@imhalawa/forge-sdk'

import { createTicket } from './contracts/create-ticket'
import { findTickets } from './contracts/find-tickets'
import { listTicketStatuses } from './contracts/list-ticket-statuses'
import { moveTicket } from './contracts/move-ticket'
import { readTicket } from './contracts/read-ticket'
import { readTreeNode } from './contracts/read-tree-node'
import { updateTicket } from './contracts/update-ticket'
import { refreshTickets } from './jobs/refresh-tickets'
import type { Settings } from './settings'

const REFRESH_SECONDS = 60

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-ticket', readTicket)
  .offer('find-tickets', findTickets)
  .offer('list-ticket-statuses', listTicketStatuses)
  .offer('create-ticket', createTicket)
  .offer('update-ticket', updateTicket)
  .offer('move-ticket', moveTicket)
  .every(REFRESH_SECONDS, refreshTickets)
  .start()
