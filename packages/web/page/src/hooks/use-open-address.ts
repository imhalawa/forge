import type { View } from '@imhalawa/forge-sdk/contributes'

import { request } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import { paneOpeners } from '../domain/module-views'
import { useAdded } from './use-page-views'

export const accepted = async ({ accepts }: Added<View>, address: string): Promise<boolean> =>
  !accepts || request(accepts, address).then(answer => answer !== undefined && answer !== null, () => false)

export const useOpenAddress = (talk?: (address: string) => void) => {
  const { views, containers } = useAdded()

  return (address: string): void => {
    const open = () => {
      location.hash = `#/open/${encodeURIComponent(address)}`
    }
    const [view] = paneOpeners(views, containers, address)
    if (!talk || !view) return open()
    accepted(view, address).then(isTaken => (isTaken ? talk(address) : open()))
  }
}
