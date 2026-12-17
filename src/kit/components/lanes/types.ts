export type LaneRole = 'accent' | 'danger'

export type LaneSpan = { lane: number; from: number; to: number; role?: LaneRole }

export type LanePoint = { lane: number; at: number; n: number; role?: LaneRole }

export type LanesProps = {
  id: string
  lanes: string[]
  spans: LaneSpan[]
  points?: LanePoint[]
  cols?: number
  labelWidth?: number
  alt: string
}
