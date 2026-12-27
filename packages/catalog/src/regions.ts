import type { Destination, Region } from "@rent/domain"
import { onCatalog } from "./state.ts"

export let regions: ReadonlyArray<Region> = []

let inRegion = new Map<string, Array<Destination>>()

onCatalog((data) => {
  regions = data.regions
  inRegion = new Map(data.regions.map(({ id }) => [id, []]))
  for (const destination of data.destinations) inRegion.get(destination.region)?.push(destination)
})

export const destinationsIn = (id: string): ReadonlyArray<Destination> => inRegion.get(id) ?? []
