// Hidden minigame: your own animal flaps between stacks of game pieces.
import { useEffect, useRef } from 'react'
import { load, save } from '../storage'
import { t } from '../strings.de'
import { Sheet } from '../ui/Sheet'
import { COLUMN, FLOOR, H, W, X, flap, midOf, newFlight, step, type Flight, type Look } from './flappy'

const INK = '#33291c'
const PAPER = '#fffdf6'
const RED = '#b0432b'
const GOLD = '#f0c04a'
const SIZE = 38
// So that the tap meant for the crash doesn't start over right away.
const RESTART_MS = 600

type Context = CanvasRenderingContext2D

function box(ctx: Context, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.5
  ctx.beginPath()
  // Older phones lack rounded rectangles.
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 5)
  else ctx.rect(x, y, w, h)
  ctx.fill()
  ctx.stroke()
}

/** Pieces stacked from the open end of the column outwards. */
function column(ctx: Context, x: number, from: number, to: number, dir: 1 | -1, look: Look) {
  const size = look === 'dice' ? COLUMN : look === 'cards' ? 20 : 34
  for (let i = 0, edge = from; (to - edge) * dir > 0; i++, edge += size * dir) {
    const top = dir === 1 ? edge : edge - size
    if (look === 'dice') {
      box(ctx, x, top, COLUMN, size, i % 2 ? PAPER : RED)
      ctx.fillStyle = i % 2 ? INK : PAPER
      for (const p of i % 3 ? [12, 23, 34] : [12, 34]) {
        ctx.beginPath()
        ctx.arc(x + p, top + p, 4, 0, 7)
        ctx.fill()
      }
    } else if (look === 'cards') {
      box(ctx, x + (i % 2 ? 3 : 0), top, COLUMN - 3, size, ['#8fc1de', PAPER, '#c8aee3'][i % 3]!)
    } else {
      box(ctx, x, top, COLUMN, size, '#c98a4b')
      box(ctx, x + 6, top + size / 2 - 3, COLUMN - 12, 6, '#dca566')
    }
  }
  // The cap marks the exact edge of the gap.
  const cap = dir === 1 ? from : from - 10
  box(ctx, x - 4, cap, COLUMN + 8, 10, look === 'wood' ? '#dca566' : GOLD)
}

function star(ctx: Context, x: number, y: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const r = i % 2 ? 5.8 : 12
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r)
  }
  ctx.closePath()
  ctx.fillStyle = GOLD
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.fill()
  ctx.stroke()
}

function draw(ctx: Context, f: Flight, animal: HTMLImageElement, best: number, now: number) {
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#e6d8b8'
  for (let i = 0; i < 5; i++) {
    const x = ((((i * 97 - f.travelled * 0.25) % 485) + 485) % 485) - 60
    const y = 40 + ((i * 83) % 280)
    ctx.beginPath()
    ctx.arc(x, y, 14, 0, 7)
    ctx.arc(x + 17, y - 7, 18, 0, 7)
    ctx.arc(x + 36, y, 13, 0, 7)
    ctx.fill()
  }
  for (const g of f.gates) {
    const mid = midOf(f, g)
    column(ctx, g.x, mid - g.gap / 2, -40, -1, g.look)
    column(ctx, g.x, mid + g.gap / 2, FLOOR, 1, g.look)
  }
  ctx.fillStyle = '#e3d4b1'
  ctx.fillRect(0, FLOOR, W, H - FLOOR)
  ctx.fillStyle = INK
  ctx.fillRect(0, FLOOR, W, 2.5)
  for (const s of f.stars) star(ctx, s.x, s.y + Math.sin(f.time * 4 + s.x / 30) * 3)

  ctx.save()
  const ready = f.state === 'ready'
  ctx.translate(X, ready ? H / 2 + Math.sin(now / 250) * 6 : f.y)
  ctx.rotate(ready ? 0 : Math.max(-0.35, Math.min(0.7, f.vy / 600)))
  ctx.drawImage(animal, -SIZE / 2, -SIZE / 2, SIZE, SIZE)
  ctx.restore()

  const write = (text: string, x: number, y: number, size = 24) => {
    ctx.font = `600 ${size}px Caveat, cursive`
    ctx.lineWidth = 5
    ctx.strokeStyle = PAPER
    ctx.lineJoin = 'round'
    ctx.strokeText(text, x, y)
    ctx.fillStyle = INK
    ctx.fillText(text, x, y)
  }
  ctx.textAlign = 'center'
  for (const p of f.pops) write('+3', p.x, p.y - p.age * 40)
  if (ready) write(t.eggStart, W / 2, 130, 30)
  if (f.state === 'over') {
    write(t.eggCrash, W / 2, 150, 30)
    write(t.eggAgain, W / 2, 180)
  }
  ctx.textAlign = 'right'
  write(t.eggScore(f.score, best), W - 8, 24)
}

export default function FlappyEgg({
  animal,
  color,
  onClose,
}: {
  /** The inside of the player's avatar drawing. */
  animal: string
  color: string
  onClose: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const tap = useRef(() => {})

  useEffect(() => {
    const element = canvas.current!
    const ctx = element.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    element.width = W * dpr
    element.height = H * dpr
    ctx.scale(dpr, dpr)

    const image = new Image()
    image.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="152" height="152" viewBox="-4 -8 108 108">${animal}</svg>`,
      )

    let flight = newFlight()
    // The best flight on this phone, kept for good.
    let best = Number(load('egg-best')) || 0
    let crashedAt = 0
    let before = performance.now()
    let frame = requestAnimationFrame(function loop(now) {
      // A paused tab must not jump ahead.
      const dt = Math.min(Math.max(now - before, 0) / 1000, 0.04)
      before = now
      const flying = flight.state === 'run'
      step(flight, dt)
      if (flying) {
        // Saved at once, so that closing in mid-flight keeps it.
        if (flight.score > best) {
          best = flight.score
          save('egg-best', String(best))
        }
        if (flight.state === 'over') crashedAt = now
      }
      draw(ctx, flight, image, best, now)
      frame = requestAnimationFrame(loop)
    })

    tap.current = () => {
      if (flight.state !== 'over') flap(flight)
      else if (performance.now() - crashedAt > RESTART_MS) flight = newFlight()
    }
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'ArrowUp') return
      e.preventDefault()
      if (!e.repeat) tap.current()
    }
    window.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', key)
    }
  }, [animal])

  return (
    <Sheet title={t.eggTitle} doneLabel={t.close} color={color} onClose={onClose}>
      <canvas
        ref={canvas}
        className="egg-canvas"
        onPointerDown={(e) => {
          e.preventDefault()
          tap.current()
        }}
      />
    </Sheet>
  )
}
