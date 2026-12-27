import { mkdir } from "node:fs/promises"
import sharp from "sharp"

const dir = "apps/web/public/art"
const frame = 320
const size = 176
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)))

const blue = (v) => [v * 0.02, v * 0.72, v * 0.98]

const paint = {
  calendar: null,
  mascot: (r, g, b) => (r > 120 && g > 110 && b < 110 ? [r * 1.12, g * 1.06, b * 1.1] : [r, g, b]),
  modem: null,
  phone: null,
  sim: (r, g, b) => (b > r * 0.75 ? [r, g, b] : r > 140 ? blue(r * 1.02) : [r * 1.9 + 22, g * 1.95 + 18, b * 1.2 + 10]),
  suitcase: (r, g, b) => (r > 90 ? blue(g) : [r, g, b]),
}

const only = process.argv[2]
for (const [name, tint] of Object.entries(paint)) {
  if (only && only !== name) continue
  const { data, info } = await sharp(`${dir}/${name}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const count = info.width / frame
  let [x0, y0, x1, y1] = [frame, frame, 0, 0]
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4
      if (data[i + 3] <= 40) continue
      const fx = x % frame
      x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      if (tint) [data[i], data[i + 1], data[i + 2]] = tint(data[i], data[i + 1], data[i + 2]).map(clamp)
    }
  const side = Math.max(y1 - y0, x1 - x0) + 6
  const left = Math.round((x0 + x1) / 2 - side / 2)
  const top = Math.round((y0 + y1) / 2 - side / 2)
  const sheet = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
  const png = await sheet.png().toBuffer()
  const frames = await Promise.all(
    Array.from({ length: count }, async (_, i) => ({
      input: await sharp(png).extract({ left: i * frame + left, top, width: side, height: side }).resize(size).png().toBuffer(),
      left: i * size,
      top: 0,
    })),
  )
  if (name === "calendar") {
    await mkdir(`${dir}/kalender`, { recursive: true })
    const sizes = await Promise.all(frames.map(({ input }, day) => sharp(input).webp({ quality: 84 }).toFile(`${dir}/kalender/${day}.webp`)))
    console.log(name, `${count} berkas`, `${Math.round(Math.max(...sizes.map((file) => file.size)) / 1024)} KB paling besar`)
    continue
  }
  if (name !== "mascot") await sharp(frames[0].input).webp({ quality: 84 }).toFile(`${dir}/${name}-diam.webp`)
  const out = await sharp({ create: { width: count * size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(frames)
    .webp({ quality: 84 })
    .toFile(`${dir}/${name}-kecil.webp`)
  console.log(name, `${count} bingkai`, `${Math.round(out.size / 1024)} KB`)
}
