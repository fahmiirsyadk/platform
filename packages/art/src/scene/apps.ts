import { CanvasTexture, SRGBColorSpace } from "three"
import { palette } from "./palette.ts"

const W = 480
const H = 1008

type Draw = (ctx: CanvasRenderingContext2D) => void

const bar = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = 14) => {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

const map: Draw = (ctx) => {
  ctx.fillStyle = "#e9f0ea"
  ctx.fillRect(0, 0, W, H)
  bar(ctx, -40, 560, 300, 260, "#cfe6c4", 40)
  bar(ctx, 300, 120, 260, 200, "#bfe3f5", 60)
  ctx.lineCap = ctx.lineJoin = "round"
  ctx.strokeStyle = "#fff"
  for (const [width, points] of [[34, [[-20, 300], [500, 420]]], [34, [[140, -20], [220, 1040]]], [22, [[-20, 700], [500, 620]]], [22, [[380, 300], [340, 1040]]]] as const) {
    ctx.lineWidth = width
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  }
  ctx.strokeStyle = palette.sky
  ctx.lineWidth = 20
  ctx.beginPath()
  ctx.moveTo(204, 800)
  ctx.lineTo(188, 672)
  ctx.lineTo(366, 640)
  ctx.lineTo(378, 392)
  ctx.stroke()
  ctx.fillStyle = "#d8402f"
  ctx.beginPath()
  ctx.arc(378, 372, 30, 0, Math.PI * 2)
  ctx.fill()
  bar(ctx, 28, 110, W - 56, 84, "#fff", 24)
  bar(ctx, 60, 142, 200, 20, "#aab6c2", 10)
  bar(ctx, 0, 856, W, 200, "#fff", 36)
  bar(ctx, 40, 892, 180, 26, palette.ink, 12)
  bar(ctx, 40, 934, 260, 18, "#aab6c2", 9)
}

const chat: Draw = (ctx) => {
  ctx.fillStyle = "#f3f6f9"
  ctx.fillRect(0, 0, W, H)
  bar(ctx, 0, 0, W, 170, "#fff", 0)
  ctx.fillStyle = palette.sky
  ctx.beginPath()
  ctx.arc(80, 118, 30, 0, Math.PI * 2)
  ctx.fill()
  bar(ctx, 128, 106, 170, 24, palette.ink, 12)
  const lines = [[0, 280, 74], [0, 200, 74], [1, 300, 118], [0, 250, 74], [1, 180, 74], [1, 260, 74], [0, 310, 118]] as const
  let y = 210
  for (const [mine, w, h] of lines) {
    bar(ctx, mine ? W - w - 28 : 28, y, w, h, mine ? palette.sky : "#fff", 28)
    for (let k = 0; k < h / 44 - 1; k++) bar(ctx, (mine ? W - w - 28 : 28) + 28, y + 28 + k * 40, w - 56 - k * 50, 16, mine ? "#d9f3ff" : "#c3ced8", 8)
    y += h + 20
  }
}

const photo = (image: HTMLImageElement): Draw => (ctx) => {
  const scale = Math.max(W / image.width, H / image.height)
  ctx.drawImage(image, (W - image.width * scale) / 2, (H - image.height * scale) / 2, image.width * scale, image.height * scale)
  for (let i = 0; i < 3; i++) bar(ctx, 28 + i * 144, 92, 132, 8, i === 0 ? "#fff" : "rgb(255 255 255 / 0.5)", 4)
  bar(ctx, 28, H - 110, 330, 64, "rgb(255 255 255 / 0.28)", 32)
  ctx.fillStyle = "#fff"
  ctx.beginPath()
  ctx.arc(W - 62, H - 78, 30, 0, Math.PI * 2)
  ctx.fill()
}

function textureOf(draw: Draw): CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (ctx) draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function appScreens(photos: ReadonlyArray<string>): ReadonlyArray<CanvasTexture> {
  const shots = photos.map((src) => {
    const texture = textureOf((ctx) => {
      ctx.fillStyle = "#cfe3ee"
      ctx.fillRect(0, 0, W, H)
    })
    const image = new Image()
    image.onload = () => {
      const ctx = (texture.image as HTMLCanvasElement).getContext("2d")
      if (ctx) photo(image)(ctx)
      texture.needsUpdate = true
    }
    image.src = src
    return texture
  })
  const plain = [textureOf(map), textureOf(chat)]
  return shots.flatMap((shot, i) => [shot, ...(plain[i] ? [plain[i]] : [])])
}
