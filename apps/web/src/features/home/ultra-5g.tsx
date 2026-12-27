import { Headline, Inked, keyClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { StartTripButton } from "@/features/booking/start-trip-button"
import { ModemCompare } from "./modem-compare"

export function Ultra5gSpotlight() {
  const t = useTranslations("home.ultra5g")
  return (
    <section id="ultra-5g" aria-labelledby="judul-5g" className="band-top shell">
      <div className="billboard" style={{ "--columns": "minmax(0, 1.2fr) minmax(20.5rem, 0.97fr) minmax(0, 1.13fr)" } as CSSProperties}>
        <Inked tone="paper" className="billboard-cell content-center justify-items-start">
          <Headline id="judul-5g" script={t("script")}>
            {t("title")}
          </Headline>
          <p className="mt-5 max-w-[40ch] text-lead">{t("lead")}</p>
          <StartTripButton change={{ product: "wifi", destination: "japan" }} step="when" className={keyClass("brand", "lg", "group mt-7")}>
            {t("rent")}
            <ArrowRightIcon aria-hidden="true" className="size-5 transition-[translate] duration-250 ease-stop group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
          </StartTripButton>
        </Inked>
        <ModemCompare />
      </div>
    </section>
  )
}
