import type { VendorId } from '../../vendors'

export type VendorProps = { id: string; vendor: VendorId; code: string; title?: string; state?: string; onOpen?: () => void }
