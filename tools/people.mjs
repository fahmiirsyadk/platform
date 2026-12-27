import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"

const input = new URL("../apps/web/foto-mentah/", import.meta.url).pathname
const output = new URL("../apps/web/public/people/", import.meta.url).pathname
const campaign = new URL("../apps/web/public/kampanye/", import.meta.url).pathname
const manifest = new URL("../apps/web/src/content/people.json", import.meta.url)

const shots = {
  ...Object.fromEntries(["japan", "south-korea", "singapore", "saudi-arabia", "malaysia", "europe"].map((slug) => [`tujuan-${slug}`, { cutout: false, height: 1500 }])),
  "3-rombongan": { cutout: false, height: 1200 },
  "4-konsultan": { cutout: false, height: 1500 },
  "5-booth": { cutout: false, height: 1200 },
}

function cutoutFilter(path, height) {
  const key = "chromakey=0x00B140:0.13:0.05,despill=type=green:mix=0.6"
  const { stderr } = spawnSync("ffmpeg", ["-hide_banner", "-loop", "1", "-t", "0.2", "-i", path, "-vf", `format=rgba,${key},alphaextract,bbox=min_val=40`, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1e8 })
  const box = /crop=(\d+:\d+:\d+:\d+)/.exec(stderr)?.[1]
  return `format=rgba,${key}${box ? `,crop=${box}` : ""},scale=-2:${height}:flags=lanczos+accurate_rnd`
}

mkdirSync(input, { recursive: true })
const files = existsSync(input) ? readdirSync(input) : []
const ready = {}

for (const [name, { cutout, height }] of Object.entries(shots)) {
  const file = files.find((f) => f.replace(/\.[^.]+$/, "") === name)
  if (!file) {
    console.log(`${name}: belum ada`)
    continue
  }
  const probe = (path) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", path]).toString().trim().split(",").map(Number)
  const filter = cutout ? cutoutFilter(input + file, height) : `scale=-2:${height}:flags=lanczos+accurate_rnd`
  const target = `${output}${name}.webp`
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", input + file, "-vf", filter, "-frames:v", "1", "-c:v", "libwebp", "-quality", "92", target])
  const [w, h] = probe(target)
  ready[name] = { src: `/people/${name}.webp`, ratio: Number((w / h).toFixed(3)) }
  console.log(`${name}: ${w} x ${h}`)
}

for (const [name, height] of Object.entries({ meja: 1600, potret: 1600, lempar: 1600, shibuya: 1600, masuk: 1600, jalan: 1800 })) {
  const file = files.find((f) => f.replace(/\.[^.]+$/, "") === `kampanye-${name}`)
  if (!file) {
    console.log(`kampanye-${name}: belum ada`)
    continue
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", input + file, "-vf", name === "jalan" ? cutoutFilter(input + file, height) : `scale=-2:${height}:flags=lanczos+accurate_rnd,unsharp=5:5:0.4:5:5:0.0`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "94", `${campaign}${name}.webp`])
  console.log(`kampanye-${name}: siap`)
}
writeFileSync(manifest, `${JSON.stringify(ready, null, 2)}\n`)
