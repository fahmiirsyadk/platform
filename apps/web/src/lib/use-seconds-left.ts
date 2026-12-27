import { useSyncExternalStore } from "react"

const everyHalfSecond = (tick: () => void) => {
  const timer = setInterval(tick, 500)
  return () => clearInterval(timer)
}

export const useSecondsLeft = (until: number): number | null =>
  useSyncExternalStore(
    everyHalfSecond,
    () => Math.max(0, Math.ceil((until - Date.now()) / 1000)),
    () => null,
  )
