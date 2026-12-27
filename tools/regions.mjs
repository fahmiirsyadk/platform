/**
 * Memecah data wilayah Indonesia menjadi satu berkas per provinsi di `apps/web/public/wilayah`.
 *
 * Sumber, keduanya MIT, hak cipta Cahya DSN:
 * - https://github.com/cahyadsn/wilayah           db/wilayah.sql
 * - https://github.com/cahyadsn/wilayah_kodepos   json/wilayah_kodepos.min.json
 *
 * Pakai: npm run regions -- wilayah.sql wilayah_kodepos.min.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

const [sql, postal] = process.argv.slice(2)
if (!sql || !postal) throw new Error("Pakai: npm run regions -- wilayah.sql wilayah_kodepos.min.json")

const out = new URL("../apps/web/public/wilayah/", import.meta.url)
const codes = JSON.parse(readFileSync(postal, "utf8"))
const short = { "Daerah Istimewa Yogyakarta": "DI Yogyakarta", "Daerah Khusus Ibukota Jakarta": "DKI Jakarta", "Daerah Khusus Jakarta": "DKI Jakarta" }

const provinces = new Map()
let villages = 0
let blank = 0
for (const [, code, raw] of readFileSync(sql, "utf8").matchAll(/\('([\d.]+)','((?:[^'\\]|''|\\.)*)'\)/g)) {
  const name = raw.replace(/''|\\'/g, "'").trim()
  const [p, c, d, v] = code.split(".")
  if (!c) provinces.set(p, { name: short[name] ?? name, cities: new Map() })
  else if (!d) provinces.get(p).cities.set(c, { name: name.replace(" Administrasi", ""), districts: new Map() })
  else if (!v) provinces.get(p).cities.get(c).districts.set(d, { name, villages: [] })
  else {
    villages++
    if (!codes[code]) blank++
    provinces.get(p).cities.get(c).districts.get(d).villages.push([name, codes[code] ?? ""])
  }
}

const byName = (a, b) => a[0].localeCompare(b[0], "id")
const distinct = (list) => {
  const seen = new Map()
  return list.map(([name, code]) => {
    const twins = list.filter(([other]) => other === name)
    if (twins.length === 1) return [name, code]
    const n = (seen.get(name) ?? 0) + 1
    seen.set(name, n)
    return [`${name} (${new Set(twins.map((t) => t[1])).size === twins.length && code ? code : n})`, code]
  })
}

mkdirSync(out, { recursive: true })
const file = (name) => `${name.toLowerCase().replaceAll(" ", "-")}.json`
let largest = 0
for (const { name, cities } of provinces.values()) {
  const tree = [...cities.values()]
    .map((city) => [city.name, [...city.districts.values()].map((d) => [d.name, distinct(d.villages).sort(byName)]).sort(byName)])
    .sort(byName)
  const text = JSON.stringify(tree)
  largest = Math.max(largest, text.length)
  writeFileSync(new URL(file(name), out), text)
}
console.log([...provinces.values()].map((p) => p.name).sort().join(", "))
console.log(`${provinces.size} provinsi, ${villages} desa dan kelurahan, ${blank} tanpa kode pos, berkas terbesar ${Math.round(largest / 1024)} KB`)
