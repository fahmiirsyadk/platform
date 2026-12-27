import { findDestination } from "@rent/catalog"
import type { Destination } from "@rent/domain"
import { useTranslations } from "next-intl"

export type Place = NonNullable<Destination["place"]>

export const placeOf = (slug: string): Place | undefined => findDestination(slug)?.place

const rad = (deg: number) => (deg * Math.PI) / 180

export function kmFromJakarta([lat, lon]: Place["at"]): number {
  const [lat0, lon0] = [-6.2, 106.85]
  const h = Math.sin(rad(lat - lat0) / 2) ** 2 + Math.cos(rad(lat0)) * Math.cos(rad(lat)) * Math.sin(rad(lon - lon0) / 2) ** 2
  return Math.round((2 * 6371 * Math.asin(Math.sqrt(h))) / 10) * 10
}

function hoursFromJakarta(zone: string): number {
  const now = new Date()
  const at = (timeZone: string) => new Date(now.toLocaleString("en-US", { timeZone })).getTime()
  return Math.round((at(zone) - at("Asia/Jakarta")) / 3_600_000)
}

export function useTimeNote(): (zone: string) => string {
  const t = useTranslations("words.clock")
  return (zone) => {
    const hours = hoursFromJakarta(zone)
    return hours === 0 ? t("same") : t(hours > 0 ? "ahead" : "behind", { hours: Math.abs(hours) })
  }
}
