export type WaterfallSpan = { name: string; depth?: number; from: number; to: number; failed?: boolean }

export type WaterfallProps = {
  id: string
  title: string
  spans: readonly WaterfallSpan[]
  scale: number
  unit: string
  failed?: boolean
  alt?: string
}
