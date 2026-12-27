"use client"

import { type DestinationMatch, catalogVersion, searchDestinations } from "@rent/catalog"
import { useEffect, useState } from "react"

const WAIT = 160
const KEEP = 60

const found = new Map<string, ReadonlyArray<DestinationMatch>>()
let version = catalogVersion()

const keyOf = (query: string) => query.trim().toLowerCase().replace(/\s+/g, " ")

export function findDestinations(query: string): ReadonlyArray<DestinationMatch> {
  const key = keyOf(query)
  if (key === "") return []
  if (version !== catalogVersion()) {
    found.clear()
    version = catalogVersion()
  }
  const known = found.get(key)
  if (known) return known
  const matches = searchDestinations(key)
  found.set(key, matches)
  const [oldest] = found.keys()
  if (found.size > KEEP && oldest !== undefined) found.delete(oldest)
  return matches
}

export function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(id)
  }, [value, wait])
  return settled
}

interface DestinationSearch {
  readonly query: string
  readonly matches: ReadonlyArray<DestinationMatch>
  readonly pending: boolean
}

export function useDestinationSearch(typed: string): DestinationSearch {
  const key = keyOf(typed)
  const [settled, setSettled] = useState(key)
  const query = key === "" || found.has(key) ? key : settled
  useEffect(() => {
    if (key === settled) return
    const id = setTimeout(() => setSettled(key), query === key ? 0 : WAIT)
    return () => clearTimeout(id)
  }, [key, query, settled])
  return { query, matches: findDestinations(query), pending: query !== key }
}
