import { findDestination } from "@rent/catalog"
import { Atom } from "effect/reactivity"

export const finderAtom = Atom.keepAlive(Atom.make<"unused" | "open" | "closed">("unused"))

const STORE = "reroute:tujuan-terakhir"
const KEEP = 3

const readRecent = (): ReadonlyArray<string> => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]")
    return Array.isArray(saved) ? saved.filter((slug): slug is string => typeof slug === "string" && findDestination(slug) !== undefined).slice(0, KEEP) : []
  } catch {
    return []
  }
}

export const recentAtom = Atom.writable(readRecent, (ctx, slug: string) => {
  const next = [slug, ...readRecent().filter((other) => other !== slug)].slice(0, KEEP)
  try {
    localStorage.setItem(STORE, JSON.stringify(next))
  } catch {
  }
  ctx.setSelf(next)
})
