import { columns } from "@rent/ui/led-font"
import { CanvasTexture, SRGBColorSpace } from "three"
import { palette } from "./palette.ts"

export interface ScreenContent {
  readonly time: string
  readonly city: string
  readonly price: string
  readonly network?: string
}

const W = 640
const H = 960

function led(ctx: CanvasRenderingContext2D, text: string, y: number, dot: number, color: string, left?: number) {
  const bits = columns(text)
  const x0 = left ?? (W - bits.length * dot) / 2
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = dot * 0.9
  bits.forEach((column, x) => {
    for (let row = 0; row < 7; row++) {
      if (!((column >> row) & 1)) continue
      ctx.beginPath()
      ctx.arc(x0 + x * dot + dot / 2, y + row * dot, dot * 0.4, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  ctx.shadowBlur = 0
}

const fit = (text: string, max: number) => Math.min(max, (W - 96) / columns(text).length)

export function drawModem(ctx: CanvasRenderingContext2D, { time, city, price, network = "4G" }: ScreenContent) {
  ctx.fillStyle = palette.glass
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = "rgb(255 255 255 / 0.055)"
  for (let y = 30; y < H; y += 17) for (let x = 24; x < W; x += 17) ctx.fillRect(x, y, 5, 5)
  ctx.fillStyle = palette.sun
  for (let i = 0; i < 4; i++) {
    const h = 26 + i * 22
    ctx.fillRect(56 + i * 34, 150 - h, 22, h)
  }
  led(ctx, network, 88, 9, palette.white, W - 56 - columns(network).length * 9)
  led(ctx, time, 330, fit(time, 20), palette.white)
  led(ctx, city, 560, fit(city, 13), palette.sky)
  led(ctx, price, 760, fit(price, 13), palette.sun)
}

export function drawPhone(ctx: CanvasRenderingContext2D, { time, city }: ScreenContent) {
  ctx.fillStyle = palette.sky
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = palette.ink
  led(ctx, time, 96, fit(time, 11), palette.ink)
  ctx.fillStyle = "#fff"
  ctx.fillRect(110, 240, 420, 420)
  const cells = 17
  const size = 372 / cells
  let seed = 19
  ctx.fillStyle = palette.ink
  for (let y = 0; y < cells; y++)
    for (let x = 0; x < cells; x++) {
      seed = (seed * 16807) % 2147483647
      const zone = (x < 5 && y < 5) || (x > 11 && y < 5) || (x < 5 && y > 11)
      if (!zone && seed % 100 < 47) ctx.fillRect(134 + x * size, 264 + y * size, size + 0.7, size + 0.7)
    }
  for (const [cx, cy] of [[0, 0], [12, 0], [0, 12]] as const) {
    const x = 134 + cx * size
    const y = 264 + cy * size
    ctx.lineWidth = size
    ctx.strokeStyle = palette.ink
    ctx.strokeRect(x + size / 2, y + size / 2, size * 4, size * 4)
    ctx.fillRect(x + size * 1.7, y + size * 1.7, size * 1.6, size * 1.6)
  }
  led(ctx, city, 780, fit(city, 12), palette.ink)
}

export function screenTexture(draw: typeof drawModem) {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return {
    texture,
    update(content: ScreenContent) {
      if (ctx) draw(ctx, content)
      texture.needsUpdate = true
    },
  }
}
