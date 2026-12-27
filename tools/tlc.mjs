import { execFile, execFileSync } from "node:child_process"
import { globSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const dir = new URL("../spec/", import.meta.url).pathname
const found = () => {
  try {
    return execFileSync("sh", ["-c", "command -v tlc"], { encoding: "utf8" }).trim()
  } catch {
    return globSync("/nix/store/*-tlaplus-*/bin/tlc")[0]
  }
}
const tlc = process.env.TLC ?? found()
if (!tlc) {
  console.error("TLC belum terpasang. Isi variabel TLC dengan alamat perintahnya.")
  process.exit(1)
}

const model = { RentalDeposit: "RentalContoh" }
const only = process.argv[2]
const jobs = readdirSync(dir)
  .filter((file) => file.endsWith(".cfg") && (!only || file.startsWith(only)))
  .map((file) => {
    const text = readFileSync(join(dir, file), "utf8")
    const spec = file.split(".")[0]
    const rule = /Harus gagal di (\w+)\./.exec(text)?.[1]
    return { file, rule, temporal: rule !== undefined && new RegExp(`^PROPERTIES.*\\b${rule}\\b`, "m").test(text), spec: `${model[spec] ?? spec}.tla` }
  })
  .sort((a, b) => Number(a.rule !== undefined) - Number(b.rule !== undefined))

const scratch = mkdtempSync(join(tmpdir(), "tlc-"))
let bad = 0

const check = ({ file, rule, temporal, spec }) =>
  new Promise((done) => {
    execFile(tlc, ["-workers", "2", "-metadir", join(scratch, file), "-config", file, spec], { cwd: dir, maxBuffer: 1 << 28 }, (_, out) => {
      const broken = /Invariant (\w+) is violated/.exec(out)?.[1] ?? (/Temporal properties were violated/.test(out) ? "temporal" : undefined)
      const clean = /No error has been found/.test(out)
      const ok = rule ? broken === (temporal ? "temporal" : rule) : clean
      const states = [...out.matchAll(/([\d,]+) distinct states found/g)].at(-1)?.[1] ?? "0"
      if (!ok) bad++
      console.log(`${ok ? "ok   " : "SALAH"}  ${file.padEnd(46)} ${rule ? `tertangkap ${rule}` : `lolos, ${Number(states.replaceAll(",", "")).toLocaleString("id-ID")} keadaan`}`)
      if (!ok) console.log(out.split("\n").filter((line) => /Error|violated|\*\*\*/.test(line)).join("\n"))
      done()
    })
  })

const queue = [...jobs]
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) await check(job) }))
rmSync(scratch, { recursive: true, force: true })
console.log(bad ? `${bad} spesifikasi tidak sesuai harapan` : `${jobs.length} pemeriksaan sesuai harapan`)
process.exit(bad ? 1 : 0)
