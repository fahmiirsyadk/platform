import { catalogVersion, publishCatalog } from "@rent/catalog"
import { seed } from "@rent/catalog/seed"
import { catalogEntries, onSale, todayInJakarta } from "@rent/domain"
import { cache } from "react"

const source = `${process.env.API_URL ?? "http://127.0.0.1:4000"}/api/catalog`

export const catalogTag = "katalog"

export async function newestVersion(): Promise<number | undefined> {
  const answer = await fetch(`${source}/version`, { cache: "no-store" }).catch(() => undefined)
  return answer?.ok ? ((await answer.json()) as { readonly version: number }).version : undefined
}

export const loadCatalog = cache(async (): Promise<number> => {
  try {
    const answer = await fetch(source, { next: { revalidate: 30, tags: [catalogTag] } })
    if (!answer.ok) throw new Error(`API menjawab ${answer.status}`)
    publishCatalog(await answer.json())
  } catch (error) {
    if (catalogVersion() === 0) publishCatalog({ version: 0, data: onSale(catalogEntries(seed), todayInJakarta(Date.now())) })
    console.warn("Katalog tidak terbaca dari API, memakai yang terakhir.", error instanceof Error ? error.message : error)
  }
  return catalogVersion()
})
