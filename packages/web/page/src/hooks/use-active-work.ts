import type { ActiveWork } from '../domain/active'
import { isOnAddress, type Place } from '../domain/place'
import { useShared } from './use-kept'

export const useActiveWork = (place: Place): ActiveWork | undefined => {
  const [told] = useShared<ActiveWork | undefined>('context:active', undefined)
  const isHere = !isOnAddress(place) && place.address !== undefined && told?.at === place.address
  return isHere ? told : undefined
}
