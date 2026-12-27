import type { Destination } from "@rent/domain"
import { onCatalog } from "./state.ts"

export let destinations: ReadonlyArray<Destination> = []

export let popularDestinations: ReadonlyArray<Destination> = []
export let popularSlugs: ReadonlyArray<string> = []

let bySlug = new Map<string, Destination>()

export const findDestination = (slug: string): Destination | undefined => bySlug.get(slug)

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .trim()

interface Entry {
  readonly destination: Destination
  readonly name: string
  readonly alias: ReadonlyArray<{ readonly label: string; readonly key: string }>
}

let index: ReadonlyArray<Entry> = []

onCatalog((data) => {
  destinations = data.destinations
  bySlug = new Map(destinations.map((d) => [d.slug, d]))
  popularDestinations = destinations.filter((d) => d.popular !== undefined).sort((a, b) => (a.popular ?? 0) - (b.popular ?? 0))
  popularSlugs = popularDestinations.map((d) => d.slug)
  index = destinations.map((destination) => ({
    destination,
    name: normalize(destination.name),
    alias: destination.alias.map((label) => ({ label, key: normalize(label) })),
  }))
})

export interface DestinationMatch {
  readonly destination: Destination
  readonly via?: string
  readonly guess?: boolean
}

function distance(a: string, b: string): number {
  let before: ReadonlyArray<number> = []
  let row: ReadonlyArray<number> = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (same ? 0 : 1), swapped ? before[j - 2]! + 1 : Infinity))
    }
    before = row
    row = next
  }
  return row[b.length]!
}

function guesses(q: string): ReadonlyArray<DestinationMatch> {
  if (q.length < 4) return []
  const allowed = q.length > 6 ? 2 : 1
  const miss = (key: string) => Math.min(distance(q, key), distance(q, key.slice(0, q.length)))
  return index
    .flatMap(({ destination, name, alias }) => {
      const best = [{ label: undefined as string | undefined, key: name }, ...alias].map((a) => ({ label: a.label, miss: miss(a.key) })).sort((a, b) => a.miss - b.miss)[0]
      return best && best.miss <= allowed ? [{ destination, guess: true, score: best.miss, ...(best.label ? { via: best.label } : {}) }] : []
    })
    .sort((a, b) => a.score - b.score)
}

export function searchDestinations(query: string, limit = Infinity): ReadonlyArray<DestinationMatch> {
  const q = normalize(query)
  if (q === "") return popularDestinations.slice(0, limit).map((destination) => ({ destination }))
  const ranked: Array<DestinationMatch & { score: number }> = []
  for (const { destination, name, alias } of index) {
    if (name.startsWith(q)) ranked.push({ destination, score: 0 })
    else if (name.includes(` ${q}`)) ranked.push({ destination, score: 1 })
    else {
      const hit = alias.find((a) => a.key.startsWith(q)) ?? alias.find((a) => a.key.includes(` ${q}`))
      if (hit) ranked.push({ destination, via: hit.label, score: 2 })
      else if (q.length > 2 && name.includes(q)) ranked.push({ destination, score: 3 })
    }
  }
  return (ranked.length > 0 ? ranked.sort((a, b) => a.score - b.score) : guesses(q)).slice(0, limit)
}
