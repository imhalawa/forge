import { type PointerEvent, useEffect, useRef, useState } from 'react'

const LEAST = 200
const STEP = 24

type Props = { label: string; pane: 'before' | 'after'; size?: number; onSize: (size: number | undefined) => void }

export const Resizer = ({ label, pane, size, onSize }: Props) => {
  const handle = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(LEAST)
  const widthNow = () => (pane === 'before' ? handle.current?.previousElementSibling : handle.current?.nextElementSibling)?.getBoundingClientRect().width ?? LEAST
  const grow = (by: number) => onSize(Math.max(LEAST, Math.round(widthNow() + (pane === 'before' ? by : -by))))
  useEffect(() => setShown(Math.round(widthNow())), [size])
  const drag = (event: PointerEvent<HTMLDivElement>) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    grow(event.clientX - left - width / 2)
  } }
  return (
    <div
      ref={handle} className={`resizer ${pane}`} role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={shown} aria-valuemin={LEAST} tabIndex={0} title={`${label}. Drag, or use the arrow keys. Double-click to reset.`}
      onPointerDown={event => { if (event.button === 0) { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId) } }}
      onPointerMove={drag} onDoubleClick={() => onSize(undefined)}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft') grow(-STEP)
        else if (event.key === 'ArrowRight') grow(STEP)
      }}
    />
  )
}
