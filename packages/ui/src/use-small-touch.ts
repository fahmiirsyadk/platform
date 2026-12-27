"use client"

import { useSyncExternalStore } from "react"

const query = "(max-width: 640px) and (pointer: coarse)"

const watch = (changed: () => void) => {
  const media = matchMedia(query)
  media.addEventListener("change", changed)
  return () => media.removeEventListener("change", changed)
}

export const useSmallTouch = (): boolean => useSyncExternalStore(watch, () => matchMedia(query).matches, () => false)
