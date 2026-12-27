import { type IsoDate, todayInJakarta } from "@rent/domain"
import { useSyncExternalStore } from "react"

const never = () => () => {}

export const useToday = (): IsoDate | null =>
  useSyncExternalStore(never, () => todayInJakarta(Date.now()), () => null)
