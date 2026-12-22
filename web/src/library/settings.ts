import type { AppConfig } from '../../../types'

export type Act = (action: string, body?: object) => Promise<boolean>
export type SectionProps = { config: AppConfig; act: Act }
