"use client"

import { maxPeople } from "@rent/domain"
import { PeoplePicker } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useAtom } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { tripAtom } from "./state"

export function WhoPanel() {
  const t = useTranslations("booking.who")
  const { countUnits } = useProductWords()
  const [trip, setTrip] = useAtom(tripAtom)
  const { product, people } = trip
  const modems = Math.ceil(people / 5)
  const note =
    product === "wifi"
      ? people > 5
        ? t("modems", { count: modems })
        : t("oneModem")
      : t("eachUnit", { units: countUnits(product, people) })
  return (
    <div className="grid gap-4">
      <PeoplePicker label={t("label")} value={people} max={maxPeople} share={product === "wifi" ? { size: 5, name: t("modem") } : undefined} onValueChange={(next) => setTrip({ ...trip, people: next })} />
      <p className="text-ink-soft" aria-live="polite">
        {note}
      </p>
    </div>
  )
}
