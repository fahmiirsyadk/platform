import { mkdirSync, writeFileSync } from "node:fs"
import puppeteer from "puppeteer-core"
import { traceShape } from "./trace.mjs"

const letters = {
  r: [96, [[14, -44, 9], [30, -92, 15], [44, -112, 24], [58, -98, 34], [80, -96, 20], [84, -78, 26], [66, -34, 40], [66, -4, 34], [82, 4, 14]]],
  e: [92, [[20, -26, 7], [50, -62, 9], [66, -98, 15], [50, -114, 22], [24, -86, 42], [12, -42, 50], [26, -4, 38], [58, 6, 17]]],
  o: [104, [[24, -50, 8], [58, -104, 15], [30, -92, 34], [8, -48, 50], [20, -4, 38], [54, -4, 26], [78, -48, 32], [66, -98, 24], [54, -108, 13], [78, -92, 8]]],
  u: [104, [[8, -98, 14], [2, -60, 34], [0, -20, 42], [20, 6, 30], [50, -14, 11], [76, -78, 10], [84, -104, 18], [72, -50, 40], [70, -8, 38], [86, 6, 15]]],
  t: [92, [[24, -50, 8], [54, -130, 10], [74, -196, 19], [64, -168, 34], [42, -84, 44], [26, -18, 52], [34, 8, 30], [22, -40, 9], [10, -92, 9], [34, -108, 20], [66, -112, 17]]],
}

function write(word, { slant = 0.32, turn = -7, scale = 1, weight = 0.66, wide = 1.16, at = [0, 0], from = [], tail = [] }) {
  let x = 0
  const raw = [...from]
  for (const char of word) {
    const [advance, points] = letters[char]
    for (const [px, py, w] of points) raw.push([x + px * wide, py, w])
    x += advance * wide
  }
  for (const [px, py, w] of tail) raw.push([x + px, py, w])
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  return raw.map(([px, py, w]) => {
    const sx = px - py * slant
    return [at[0] + (sx * c - py * s) * scale, at[1] + (sx * s + py * c) * scale, (w * weight + 1.5) * scale]
  })
}

const routes = {
  beranda: { box: [1440, 640], soft: 6, points: write("reroute", { scale: 1.78, at: [40, 560], from: [[-130, 46, 5], [-60, 30, 14], [-16, -4, 6]], tail: [[-12, 6, 10], [38, -34, 7], [104, -96, 12], [150, -134, 34], [168, -146, 40]] }) },
  tegak: { box: [420, 900], soft: 5, points: [...write("re", { scale: 1.75, at: [10, 300], turn: -6, from: [[-60, 40, 6], [-18, -2, 8]], tail: [] }), [372, 330, 9], [300, 470, 22], [150, 560, 60], [84, 680, 72], [150, 772, 40], [286, 700, 14], [300, 610, 26], [214, 640, 12], [206, 790, 34], [320, 872, 52], [500, 790, 14]] },
  belok: { box: [400, 300], soft: 3, points: write("re", { scale: 1.62, at: [40, 256], turn: -5, from: [[-70, 34, 5], [-14, -4, 8]], tail: [[-14, 4, 10], [24, -40, 7], [70, -98, 26], [86, -116, 42]] }) },
  putar: { box: [400, 300], soft: 3, points: write("o", { scale: 2.1, at: [104, 256], turn: -6, weight: 0.7, from: [[-90, 22, 6], [-40, 16, 18], [-6, -14, 8]], tail: [[-2, -86, 9], [40, -106, 22], [92, -140, 8]] }) },
  susur: { box: [400, 300], soft: 3, points: write("ut", { scale: 1.36, at: [52, 258], turn: -4, from: [[-80, -12, 6], [-34, -66, 16]], tail: [[-12, -100, 10], [34, -92, 7], [92, -128, 30]] }) },
}

function strokeOf({ points }) {
  const p = [points[0], ...points, points.at(-1)]
  const out = []
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]]
    const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 0.001)
    const [d1, d2, d3] = [knot(p0, p1), knot(p1, p2), knot(p2, p3)]
    const tangent = (k, a, b, c, da, db) => ((b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db) * d2
    const m1 = [0, 1, 2].map((k) => tangent(k, p0, p1, p2, d1, d2))
    const m2 = [0, 1, 2].map((k) => tangent(k, p1, p2, p3, d2, d3))
    const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.6) + 4
    for (let j = 0; j < steps; j++) {
      const t = j / steps
      const [h1, h2, h3, h4] = [2 * t ** 3 - 3 * t * t + 1, -2 * t ** 3 + 3 * t * t, t ** 3 - 2 * t * t + t, t ** 3 - t * t]
      const v = [0, 1, 2].map((k) => h1 * p1[k] + h2 * p2[k] + h3 * m1[k] + h4 * m2[k])
      out.push([v[0], v[1], Math.max(v[2], 3) / 2])
    }
  }
  return out
}

const lineOf = (route) => {
  const p = strokeOf(route).filter((_, i, all) => i % 7 === 0 || i === all.length - 1)
  return `M${p.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`).join("L")}`
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" })
const page = await browser.newPage()
await page.evaluate(`window.traceShape = ${traceShape}`)

const shapeOf = (route) =>
  page.evaluate(
    ({ discs, box, soft }) => {
      const [scale, pad] = [box[0] > 1000 ? 3 : 6, 40]
      const [w, h] = [Math.ceil((box[0] + pad * 2) * scale), Math.ceil((box[1] + pad * 2) * scale)]
      const sharp = new OffscreenCanvas(w, h)
      const ctx = sharp.getContext("2d")
      ctx.setTransform(scale, 0, 0, scale, pad * scale, pad * scale)
      for (const [x, y, r] of discs) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      const blurred = new OffscreenCanvas(w, h)
      const out = blurred.getContext("2d")
      out.filter = `blur(${soft * scale}px)`
      out.drawImage(sharp, 0, 0)
      out.filter = "none"
      out.globalCompositeOperation = "destination-in"
      out.fillRect(3, 3, w - 6, h - 6)
      return traceShape(out.getImageData(0, 0, w, h).data, w, h, scale, pad)
    },
    { discs: strokeOf(route), box: route.box, soft: route.soft },
  )

const lines = {}
const folder = new URL("../apps/web/public/garis/", import.meta.url)
mkdirSync(folder, { recursive: true })
for (const [name, route] of Object.entries(routes)) {
  const shape = await shapeOf(route)
  writeFileSync(new URL(`${name}.svg`, folder), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${route.box.join(" ")}"><path id="g" d="${shape}"/></svg>\n`)
  lines[name] = { box: route.box, reach: Math.round(Math.max(...route.points.map((q) => q[2])) * 1.5 + 16), line: lineOf(route) }
  console.log(`${name}.svg ${(shape.length / 1024).toFixed(1)} KB`)
}
await browser.close()
writeFileSync(new URL("../packages/ui/src/ribbon-lines.json", import.meta.url), JSON.stringify(lines, null, 1) + "\n")
