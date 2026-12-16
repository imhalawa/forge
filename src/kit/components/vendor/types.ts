import type { VendorId } from '../../vendors'

/** A link to a thing in a vendor's tool: its icon, its code (`ACME-123`, `#482`), a title and its state. */
export type VendorProps = { id: string; vendor: VendorId; code: string; title?: string; state?: string; onOpen?: () => void }
