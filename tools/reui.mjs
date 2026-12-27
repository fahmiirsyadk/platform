/**
 * Menyalin komponen gratis ReUI dan shadcn/ui (MIT) versi UI SDK ke `packages/ui/src/dashboard/vendor`.
 *
 *   npm run reui                    salin ulang semua yang terdaftar
 *   npm run reui -- @reui/kanban    tambah satu, beserta yang dibutuhkannya
 *
 * Hasilnya tidak disunting dengan tangan: warnanya dari `dashboard/theme.css`, penyesuaiannya di berkas pembungkus.
 */
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const style = "ui-sdk-nova"
const vendor = join(dirname(fileURLToPath(import.meta.url)), "../packages/ui/src/dashboard/vendor")
const first = ["@reui/data-grid", "@reui/data-grid-column-filter", "@reui/frame", "@reui/badge", "@reui/timeline", "@reui/alert", "sidebar", "chart", "popover", "dialog", "field", "input-group", "textarea", "combobox", "select", "checkbox", "switch", "toggle-group", "empty"]

const texts = [
  ["Toggle Sidebar", "Buka atau tutup menu"],
  ["<SheetTitle>Sidebar</SheetTitle>", "<SheetTitle>Menu</SheetTitle>"],
  ["Displays the mobile sidebar.", "Menu utama CMS"],
  ['<span className="sr-only">Close</span>', '<span className="sr-only">Tutup</span>'],
  ['aria-label="Remove"', 'aria-label="Lepas"'],
  ['render={<InputGroupButton size="icon-xs" variant="ghost" />}', 'aria-label="Buka daftar" render={<InputGroupButton size="icon-xs" variant="ghost" />}'],
  ['render={<InputGroupButton variant="ghost" size="icon-xs" />}', 'aria-label="Kosongkan" render={<InputGroupButton variant="ghost" size="icon-xs" />}'],
]

const addressOf = (name) =>
  name.startsWith("@reui/") ? `https://reui.io/r/${style}/${name.slice(6)}.json` : `https://ui.shadcn.com/r/styles/${style}/${name}.json`

function placeOf(specifier) {
  const reui = specifier.match(/^@\/components\/reui\/(.+)$/)
  if (reui) return `reui/${reui[1].split("/").at(-1)}`
  const ui = specifier.match(/^@\/(?:registry\/[^/]+|components)\/(?:ui\/)?(.+)$/) ?? specifier.match(/^@\/(hooks\/.+)$/)
  return ui ? (ui[1].startsWith("hooks/") ? ui[1] : `ui/${ui[1]}`) : undefined
}

const nameOf = (place) => (place.startsWith("reui/") ? `@reui/${place.slice(5)}` : place.split("/").at(-1))

function convert(source, from) {
  const icons = new Set()
  const needs = new Set()
  const code = texts.reduce((text, [from, to]) => text.replaceAll(from, to), source)
    .replace(/<IconPlaceholder\b([^>]*?)\/>/gs, (_, props) => {
      const icon = props.match(/lucide="(\w+)"/)?.[1]
      if (!icon) throw new Error(`Ikon tanpa nama lucide di ${from}`)
      icons.add(icon)
      return `<${icon}${props.replace(/\s*(lucide|tabler|hugeicons|phosphor|remixicon)="\w+"/g, "")}/>`
    })
    .replace(/^import \{ IconPlaceholder \} from "[^"]+"\n/gm, "")
    .replace(/from "(@\/[^"]+)"/g, (_, specifier) => {
      const place = placeOf(specifier)
      if (!place) throw new Error(`Impor tidak dikenal di ${from}: ${specifier}`)
      needs.add(nameOf(place))
      const path = relative(dirname(from), place)
      return `from "${path.startsWith(".") ? path : `./${path}`}"`
    })
  if (code.includes("IconPlaceholder")) throw new Error(`Ikon di ${from} belum terganti`)
  const imports = icons.size ? `import { ${[...icons].sort().join(", ")} } from "lucide-react"\n` : ""
  // `@ts-nocheck` harus sebelum petunjuk seperti "use client", dan impor sesudahnya.
  const directives = code.match(/^(?:(?:\s|\/\/[^\n]*\n)*"use [^"]+";?)*\s*/)[0]
  const note = `// @ts-nocheck Disalin oleh tools/reui.mjs dari ${from.startsWith("reui/") ? "ReUI" : "shadcn/ui"} (MIT). Jangan disunting.`
  return { code: [note, directives.trim(), imports + code.slice(directives.length)].filter(Boolean).join("\n"), needs }
}

const done = new Set()
async function add(name) {
  if (done.has(name)) return
  done.add(name)
  const response = await fetch(addressOf(name))
  if (!response.ok) throw new Error(`${name} tidak ada untuk ${style} (${response.status})`)
  const item = await response.json()
  for (const file of item.files) {
    const base = file.path.split("/").at(-1)
    const from = name.startsWith("@reui/") ? `reui/${base}` : file.path.includes("/hooks/") ? `hooks/${base}` : `ui/${base}`
    const { code, needs } = convert(file.content, from)
    await mkdir(dirname(join(vendor, from)), { recursive: true })
    await writeFile(join(vendor, from), code)
    for (const need of needs) await add(need)
  }
  for (const need of item.registryDependencies ?? []) if (need.startsWith("@reui/")) await add(need)
  const packages = (item.dependencies ?? []).filter((dependency) => !dependency.startsWith("@ui-sdk/"))
  console.log(name.padEnd(34), packages.join(", "))
}

const asked = process.argv.slice(2)
for (const name of asked.length ? asked : first) await add(name)
console.log(`${done.size} komponen di ${relative(process.cwd(), vendor)}`, await readdir(vendor))
