import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import puppeteer from "puppeteer-core"
import sharp from "sharp"

const base = process.env.WEB_URL ?? "http://localhost:3000"
const chrome = process.env.CHROME_PATH ?? "/usr/bin/google-chrome"
const out = new URL("../apps/web/public/art/", import.meta.url).pathname
const temp = mkdtempSync(join(tmpdir(), "rent-art-"))
const models = ["modem", "modem-5g", "phone", "sim", "suitcase"]

const FRAMES = 12
const SIZE = 320
const turnAt = (i) => -0.45 + 0.95 * Math.sin((i / FRAMES) * Math.PI)

const launch = () =>
  puppeteer.launch({ executablePath: chrome, args: ["--ignore-gpu-blocklist", "--use-angle=gl-egl", "--enable-unsafe-swiftshader"] })

async function render(model) {
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: SIZE, height: SIZE })
    await page.goto(`${base}/studio/${model}`, { waitUntil: "load" })
    await page.waitForSelector("#shot canvas")
    await new Promise((resolve) => setTimeout(resolve, 1200))
    for (let i = 0; i < FRAMES; i++) {
      await page.evaluate((turn) => window.setTurn(turn), turnAt(i))
      await new Promise((resolve) => setTimeout(resolve, 70))
      await page.screenshot({ path: join(temp, `${model}-${String(i).padStart(2, "0")}.png`), omitBackground: true })
    }
  } finally {
    await browser.close()
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(temp, `${model}-%02d.png`), "-vf", `format=rgba,tile=${FRAMES}x1:color=0x00000000`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "88", join(out, `${model}.webp`)])
  console.log(`${model}.webp, ${FRAMES} frame`)
}

async function renderSet(model, count, turn) {
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: SIZE, height: SIZE })
    await page.goto(`${base}/studio/${model}`, { waitUntil: "load" })
    await page.waitForSelector("#shot canvas")
    await page.evaluate(() => document.fonts.load('780 100px "Archivo Variable"', "0123456789"))
    await page.evaluate((t) => window.setTurn(t), turn)
    await new Promise((resolve) => setTimeout(resolve, 1200))
    for (let day = 0; day < count; day++) {
      await page.evaluate((n) => window.setDay(n), day)
      await new Promise((resolve) => setTimeout(resolve, 120))
      await page.screenshot({ path: join(temp, `${model}-${String(day).padStart(2, "0")}.png`), omitBackground: true })
    }
  } finally {
    await browser.close()
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(temp, `${model}-%02d.png`), "-vf", `format=rgba,tile=${count}x1:color=0x00000000`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "88", join(out, `${model}.webp`)])
  console.log(`${model}.webp, ${count} frame`)
}

const tones = [[0, [0, 138, 203]], [0.42, [0, 158, 222]], [0.62, [120, 208, 250]], [0.74, [255, 223, 28]], [1, [255, 223, 28]]]

async function renderDuo(model) {
  const browser = await launch()
  const shot = join(temp, `${model}-duo.png`)
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 900, height: 900 })
    await page.goto(`${base}/studio/${model}`, { waitUntil: "load" })
    await page.waitForSelector("#shot canvas")
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await page.screenshot({ path: shot, omitBackground: true })
  } finally {
    await browser.close()
  }
  const { data, info } = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const light = (i) => data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
  const seen = []
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60) seen.push(light(i))
  seen.sort((a, b) => a - b)
  const [low, high] = [seen[Math.floor(seen.length * 0.04)], seen[Math.floor(seen.length * 0.992)]]
  for (let i = 0; i < data.length; i += 4) {
    const t = Math.min(1, Math.max(0, (light(i) - low) / (high - low)))
    const n = Math.max(1, tones.findIndex(([at]) => at >= t))
    const [[from, a], [to, b]] = [tones[n - 1], tones[n]]
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(a[c] + ((b[c] - a[c]) * (t - from)) / (to - from))
  }
  const file = await sharp(data, { raw: info }).trim().resize({ height: 1000 }).webp({ quality: 82 }).toFile(join(out, `${model}-duo.webp`))
  console.log(`${model}-duo.webp ${file.width}x${file.height}, ${Math.round(file.size / 1024)} KB`)
}

const renderCalendar = () => renderSet("calendar", 32, -0.36)
const renderMascot = () => renderSet("mascot", 5, 0)

const slides = ["slide-esim", "slide-wifi", "slide-sim"]
const scenes = [...slides, "ambil", "mendarat", "kembali", ...Array.from({ length: 10 }, (_, i) => `bagi-${i + 1}`)]

async function renderScenes(names) {
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1100, height: 960 })
    for (const name of names) {
      await page.goto(`${base}/studio/adegan-${name}`, { waitUntil: "load" })
      await page.waitForSelector("#shot canvas")
      await new Promise((resolve) => setTimeout(resolve, 1500))
      const shot = join(temp, `${name}.png`)
      await page.screenshot({ path: shot, omitBackground: true })
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", shot, "-c:v", "libwebp", "-quality", "84", join(out, "adegan", `${name}.webp`)])
    }
  } finally {
    await browser.close()
  }
  console.log(`${names.length} adegan`)
}

mkdirSync(join(out, "adegan"), { recursive: true })
const only = process.argv[2]
if (only === "kalender" || only === "maskot") {
  await (only === "maskot" ? renderMascot() : renderCalendar())
  process.exit(0)
}
if (only === "duo") {
  await Promise.all(["modem", "modem-5g"].map(renderDuo))
  process.exit(0)
}
await Promise.all([
  ...(only ? [] : ["modem", "modem-5g"].map(renderDuo)),
  ...(only === "adegan" || only === "slide" ? [] : [renderCalendar(), renderMascot()]),
  ...(only === "adegan" || only === "slide" ? [] : models.map(render)),
  ...(only === "produk" ? [] : only === "slide" ? slides.map((name) => renderScenes([name])) : [0, 1, 2].map((lane) => renderScenes(scenes.filter((_, i) => i % 3 === lane)))),
])
