import { findDestination, pricedSlugs } from "@rent/catalog"
import { Link } from "@/i18n/navigation"
import { useLocal } from "@/i18n/local"
import { useTranslations } from "next-intl"
import { PlaceIcon } from "@/components/place-icon"
import { TripFrom } from "@/features/booking/trip-price"
import { SectionTitle } from "@/features/home/section-title"
import { pricesFrom } from "@/lib/prices"

export function OtherDestinations({ slug }: { readonly slug: string }) {
  const t = useTranslations("destination.other")
  const { say } = useLocal()
  const others = pricedSlugs.filter((other) => other !== slug).slice(0, 8)
  return (
    <section aria-labelledby="lain" className="band-top shell">
      <SectionTitle id="lain">{t("title")}</SectionTitle>
      <ul className="swipe mt-6 gap-x-4 gap-y-8 sm:grid sm:grid-cols-4 lg:grid-cols-8">
        {others.map((other) => {
          const next = findDestination(other)
          return next ? (
            <li key={other} className="max-sm:w-30">
              <Link href={`/ke/${other}`} className="group grid justify-items-center rounded text-center">
                <PlaceIcon slug={other} code={next.code} className="w-28" />
                <span className="font-semibold">{say(next).name}</span>
                <span className="tnum text-caption text-ink-soft">
                  <TripFrom from={pricesFrom(other)} />
                </span>
              </Link>
            </li>
          ) : null
        })}
      </ul>
    </section>
  )
}
