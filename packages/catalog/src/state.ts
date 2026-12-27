import type { Catalog, CatalogData } from "@rent/domain"

interface Board {
  version: number
  data: CatalogData
  readers?: Set<(data: CatalogData) => void>
  recent?: Map<number, CatalogData>
}

const empty: CatalogData = {
  regions: [],
  destinations: [],
  areas: [],
  plans: [],
  coupons: [],
  booths: [],
  banners: [],
  questions: [],
  products: [],
  campaigns: [],
  shop: { office: { name: "", address: "", hours: "" }, whatsapp: "", maps: "", courierWorkingDays: 0 },
}

const global = globalThis as { __katalog?: Board }
const board = (global.__katalog ??= { version: 0, data: empty })
const readers = (board.readers ??= new Set())
const recent = (board.recent ??= new Map())
const kept = 5

export function onCatalog(read: (data: CatalogData) => void): void {
  read(board.data)
  readers.add(read)
}

export function publishCatalog({ version, data }: Catalog): void {
  if (version > 0 && version === board.version) return
  board.version = version
  board.data = data
  recent.set(version, data)
  for (const old of recent.keys()) if (recent.size > kept) recent.delete(old)
  for (const read of readers) read(data)
}

export const catalogVersion = (): number => board.version

export const hasCatalog = (version: number): boolean => recent.has(version)

export const catalogScript = (version: number): string =>
  `(()=>{const c=${JSON.stringify({ version, data: recent.get(version) })},b=globalThis.__katalog;if(b?.readers){b.version=c.version;b.data=c.data;for(const read of b.readers)read(c.data)}else globalThis.__katalog=c})()`
