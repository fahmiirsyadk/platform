import { popularDestinations } from "@rent/catalog"
import { Rail } from "@/components/rail"
import Image from "next/image"
import { Link } from "@/i18n/navigation"
import { useTranslations } from "next-intl"
import { ViewTransition } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { photoOf } from "@/content/photos"
import { TripDaysNote, TripStamp } from "@/features/booking/trip-price"
import { useLocal } from "@/i18n/local"
import { pricesFrom } from "@/lib/prices"
import { SectionTitle } from "./section-title"

const swirls = [
  "M -30 330 C 48 275, 118 282, 162 224 C 204 168, 126 112, 98 164 C 72 212, 158 238, 220 166 C 266 112, 276 58, 336 22",
  "M -30 112 C 48 82, 134 86, 184 146 C 228 198, 154 256, 118 210 C 84 168, 166 134, 232 198 C 276 240, 282 296, 336 332",
] as const

export function Popular() {
  const t = useTranslations("home.popular")
  const { say } = useLocal()
  return (
    <section aria-labelledby="populer" className="band">
      <Rail
        label={t("rail")}
        heading={
          <SectionTitle id="populer" script={t("script")} note={<TripDaysNote />}>
            {t("title")}
          </SectionTitle>
        }
      >
        {popularDestinations.filter(({ photo }) => photo).map((destination, i) => {
          const { slug, code } = destination
          const { name } = say(destination)
          const swirl = swirls[i % swirls.length]!
          return (
            <li key={slug} className="w-[min(72vw,19rem)]">
              <Link href={`/ke/${slug}`} className="place-card group block">
                <span className="relative block aspect-4/5">
                  <ViewTransition name={`foto-${slug}`} share="morph" default="none">
                    <span className="stamp-frame absolute inset-0 block overflow-clip">
                      <Image src={photoOf(slug)} alt="" fill sizes="(width < 768px) 75vw, 320px" className="object-cover" />
                      <svg aria-hidden="true" viewBox="0 0 300 375" preserveAspectRatio="none" className="stamp-swirl">
                        <path d={swirl} pathLength={1} className="stamp-swirl-line" />
                      </svg>
                    </span>
                  </ViewTransition>
                  <TripStamp from={pricesFrom(slug)} className="tnum absolute top-4 left-4 z-1" />
                  <ViewTransition name={`mini-${slug}`} share="morph" default="none">
                    <span className="absolute -right-3 -bottom-12 block">
                      <PlaceIcon slug={slug} code={code} sharp="144px" className="w-36" />
                    </span>
                  </ViewTransition>
                </span>
                <span className="mt-4 block pr-32">
                  <span className="font-head-wide block text-lead leading-tight text-ink transition-[color] duration-150 group-hover:text-brand-ink">
                    {name}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </Rail>
    </section>
  )
}
