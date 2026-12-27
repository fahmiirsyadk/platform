import { useSyncExternalStore } from "react"

const everyTenSeconds = (tick: () => void) => {
  const timer = setInterval(tick, 10_000)
  return () => clearInterval(timer)
}

const clocks = new Map<string, Intl.DateTimeFormat>()

function clockIn(zone: string): Intl.DateTimeFormat {
  const known = clocks.get(zone)
  if (known) return known
  const made = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone })
  clocks.set(zone, made)
  return made
}

export function useClock(zone: string | undefined): string {
  const minute = useSyncExternalStore(everyTenSeconds, () => Math.floor(Date.now() / 60_000), () => null)
  if (minute === null) return "--:--"
  return clockIn(zone ?? "Asia/Jakarta").format(minute * 60_000)
}
