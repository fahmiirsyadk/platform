import { writeFileSync } from "node:fs"
import puppeteer from "puppeteer-core"
import { traceShape } from "./trace.mjs"

const shape = { slant: Math.tan((16 * Math.PI) / 180), soft: 3.9, scale: 10, pad: 16 }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" })
const page = await browser.newPage()
await page.evaluate(`window.traceShape = ${traceShape}`)
const result = await page.evaluate(({ slant, soft, scale, pad }) => {
  const V = 28
  const B = 24

  const pen = (draw) => {
    const path = new Path2D()
    draw(path)
    return path
  }
  const poly = (p, points) => {
    points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
    p.closePath()
  }
  const squircle = (p, cx, cy, rx, ry, power) => {
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const at = [cx + Math.sign(c) * Math.abs(c) ** (2 / power) * rx, cy + Math.sign(s) * Math.abs(s) ** (2 / power) * ry]
      if (i) p.lineTo(...at)
      else p.moveTo(...at)
    }
    p.closePath()
  }

  const R = (foot) => ({
    ink: pen((p) => {
      p.rect(0, 0, V, 100)
      p.roundRect(0, 0, 89, 66, [0, 33, 30, 0])
      p.moveTo(34, 60)
      p.lineTo(70, 56)
      p.quadraticCurveTo(80, 78, foot, 77)
      p.lineTo(foot, 100)
      p.lineTo(72, 100)
      p.quadraticCurveTo(56, 100, 50, 84)
      p.closePath()
    }),
    hole: pen((p) => p.roundRect(V, B, 34, 18.5, [3, 9, 9, 3])),
  })
  const E = (top, bottom) => ({
    ink: pen((p) => {
      p.rect(0, 0, V, 100)
      p.rect(0, 0, top, B)
      p.rect(0, 39, 74, 22)
      p.rect(0, 100 - B, bottom, B)
    }),
  })
  const O = {
    ink: pen((p) => squircle(p, 53, 50, 53, 52.5, 2.75)),
    hole: pen((p) => squircle(p, 53, 50, 23, 27, 2.6)),
  }
  const U = {
    ink: pen((p) => p.roundRect(0, 0, 98, 102, [0, 0, 44, 44])),
    hole: pen((p) => p.roundRect(V, -20, 42, 97, [0, 0, 20, 20])),
  }
  const T = {
    ink: pen((p) => {
      p.rect(0, 0, 96, B)
      p.rect(34, 0, V, 100)
    }),
  }

  const nick = (x, side, depth = 13, width = 13) => pen((p) => (side === "atas" ? poly(p, [[x - width / 2, -6], [x + width / 2, -6], [x + 2.5, depth], [x - 2.5, depth]]) : poly(p, [[x - width / 2, 106], [x + width / 2, 106], [x + 2.5, 100 - depth], [x - 2.5, 100 - depth]])))

  const groups = [
    { parts: [[R(104), 0], [E(84, 86), 97]], nicks: [nick(99, "bawah")] },
    { parts: [[R(108), 190], [O, 285], [U, 387], [T, 482], [E(84, 86), 575]], nicks: [nick(293, "bawah", 11), nick(483, "atas"), nick(576, "atas")] },
  ]
  const total = 575 + 86 + 100 * slant
  const [w, h] = [Math.ceil((total + pad * 2) * scale), Math.ceil((100 + pad * 2) * scale)]

  const trace = ({ parts, nicks }) => {
    const sharp = new OffscreenCanvas(w, h)
    const ctx = sharp.getContext("2d")
    const place = (x) => ctx.setTransform(scale, 0, -slant * scale, scale, (x + pad + 100 * slant) * scale, pad * scale)
    for (const [letter, x] of parts) {
      place(x)
      ctx.globalCompositeOperation = "source-over"
      ctx.fill(letter.ink, "nonzero")
      if (letter.hole) {
        ctx.globalCompositeOperation = "destination-out"
        ctx.fill(letter.hole)
      }
    }
    place(0)
    ctx.globalCompositeOperation = "destination-out"
    for (const bite of nicks) ctx.fill(bite)

    const blurred = new OffscreenCanvas(w, h)
    const out = blurred.getContext("2d")
    out.filter = `blur(${soft * scale}px)`
    out.drawImage(sharp, 0, 0)
    const { data } = out.getImageData(0, 0, w, h)
    return traceShape(data, w, h, scale, pad)
  }
  return { width: Math.round(total), height: 100, shapes: groups.map(trace) }
}, shape)
await browser.close()

writeFileSync(new URL("../packages/art/src/brand/lettering.json", import.meta.url), JSON.stringify(result, null, 1) + "\n")
console.log(`REROUTE: ${result.width}x${result.height}, ${JSON.stringify(result.shapes).length} karakter`)
