import { useEffect, useRef, type PointerEvent } from 'react'
import { toStored, type Point } from './line'

/** Line width as a share of the drawing area's width. */
const PEN = 0.012
/** How strongly the other lines are faded while one player's are shown. */
const FADED = 0.12

export interface PaintedLine {
  color: string
  /** See line.ts. */
  points: readonly number[]
  faded?: boolean
}

function paint(ctx: CanvasRenderingContext2D, line: PaintedLine, size: number) {
  const points: Point[] = []
  for (let i = 0; i + 1 < line.points.length; i += 2) {
    points.push([(line.points[i]! / 1000) * size, (line.points[i + 1]! / 1000) * size])
  }
  const [first, ...rest] = points
  if (!first) return
  ctx.globalAlpha = line.faded ? FADED : 1
  ctx.strokeStyle = ctx.fillStyle = line.color
  ctx.lineWidth = PEN * size
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  if (rest.length === 0) {
    ctx.arc(first[0], first[1], ctx.lineWidth / 2, 0, 2 * Math.PI)
    ctx.fill()
    return
  }
  ctx.moveTo(...first)
  // Curves through the midpoints smooth out the corners.
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!
    const [nextX, nextY] = points[i + 1]!
    ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
  }
  ctx.lineTo(...points.at(-1)!)
  ctx.stroke()
}

/**
 * The square drawing area. With `onLine`, the next touch draws one line, which
 * is reported when the finger is lifted.
 */
export function Canvas({
  lines,
  penColor,
  onLine,
  label,
}: {
  lines: readonly PaintedLine[]
  /** Colour of the line being drawn. */
  penColor?: string
  onLine?: (points: number[]) => void
  label: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The line under the finger. Kept out of state, which would be too slow.
  const stroke = useRef<{ pointerId: number; points: Point[] }>(undefined)
  const redraw = useRef(() => {})

  redraw.current = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const size = canvas.clientWidth
    const scale = window.devicePixelRatio || 1
    const pixels = Math.round(size * scale)
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, size, size)
    for (const line of lines) paint(ctx, line, size)
    if (stroke.current && penColor) {
      paint(ctx, { color: penColor, points: stroke.current.points.flat() }, size)
    }
    ctx.globalAlpha = 1
  }

  useEffect(() => redraw.current())
  useEffect(() => {
    const observer = new ResizeObserver(() => redraw.current())
    observer.observe(canvasRef.current!)
    return () => observer.disconnect()
  }, [])

  // A line that is no longer wanted (not your turn any more) is dropped.
  if (!onLine) stroke.current = undefined

  const pointOf = (canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }): Point => {
    const box = canvas.getBoundingClientRect()
    const size = canvas.clientWidth
    return [
      ((e.clientX - box.left - canvas.clientLeft) / size) * 1000,
      ((e.clientY - box.top - canvas.clientTop) / size) * 1000,
    ]
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!onLine || stroke.current || e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = { pointerId: e.pointerId, points: [pointOf(e.currentTarget, e)] }
    redraw.current()
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const current = stroke.current
    if (current?.pointerId !== e.pointerId) return
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const event of events.length > 0 ? events : [e.nativeEvent]) {
      current.points.push(pointOf(e.currentTarget, event))
    }
    redraw.current()
  }

  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const current = stroke.current
    if (current?.pointerId !== e.pointerId) return
    stroke.current = undefined
    onLine?.(toStored(current.points))
  }

  // The phone took over the touch: nothing counts, just draw again.
  function cancel(e: PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.pointerId !== e.pointerId) return
    stroke.current = undefined
    redraw.current()
  }

  return (
    <canvas
      ref={canvasRef}
      className={onLine ? 'drawing-area active' : 'drawing-area'}
      style={onLine ? { borderColor: penColor } : undefined}
      role="img"
      aria-label={label}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
    />
  )
}
