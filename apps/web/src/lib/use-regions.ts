import { useEffect, useState } from "react"

type Village = readonly [name: string, postal: string]
type District = readonly [name: string, villages: ReadonlyArray<Village>]
type City = readonly [name: string, districts: ReadonlyArray<District>]
type Regions = ReadonlyArray<City>

const loaded = new Map<string, Promise<Regions>>()

function load(province: string): Promise<Regions> {
  const known = loaded.get(province)
  if (known) return known
  const next = fetch(`/wilayah/${province.toLowerCase().replaceAll(" ", "-")}.json`).then((response) => {
    if (!response.ok) throw new Error(`Wilayah ${province}: ${response.status}`)
    return response.json() as Promise<Regions>
  })
  loaded.set(province, next)
  next.catch(() => loaded.delete(province))
  return next
}

export function useRegions(province: string): { readonly regions: Regions | null; readonly failed: boolean } {
  const [result, setResult] = useState<{ readonly province: string; readonly regions: Regions | null } | null>(null)
  useEffect(() => {
    if (!province) return
    let current = true
    load(province).then(
      (regions) => current && setResult({ province, regions }),
      () => current && setResult({ province, regions: null }),
    )
    return () => {
      current = false
    }
  }, [province])
  const ready = result?.province === province ? result : null
  return { regions: ready?.regions ?? null, failed: ready !== null && ready.regions === null }
}
