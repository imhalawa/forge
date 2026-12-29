import type { CoreEvent, Show } from './core-event'

export type Told = { id: number; at: number; address?: string; from: string; text: string; isFailed: boolean }

type Facts = { state?: string; failed?: number }

export const showsIn = ({ data }: CoreEvent, place: Show): boolean =>
  !!data.text && (data.show ?? ['activity']).includes(place)

export const isNotice = (event: CoreEvent): boolean => showsIn(event, 'news') || showsIn(event, 'toast')

export const toldOf = ({ id, at, address, data }: CoreEvent): Told =>
  ({ id, at, address, from: address?.split(':')[0] ?? '', text: data.text ?? '',
    isFailed: ((data as Facts).failed ?? 0) > 0 })
