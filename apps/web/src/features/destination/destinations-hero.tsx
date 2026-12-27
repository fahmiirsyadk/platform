import { destinations, orderableCount } from "@rent/catalog"
import { Headline, Ribbon } from "@rent/ui"
import Image from "next/image"
import { useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { photos } from "@/content/photos"
import { TripFinder } from "@/features/search/trip-finder"

export function DestinationsHero() {
  const t = useTranslations("destination.hero")
  return (
    <section aria-labelledby="judul" className="billboard billboard-low" style={{ "--columns": "1fr 1.7fr 1fr" } as CSSProperties}>
      <div className="billboard-cell billboard-photo max-lg:hidden">
        <Image src="/photos/hero-travel.jpg" alt="" fill sizes="(width < 1024px) 100vw, 40vw" quality={90} loading="eager" fetchPriority="high" className="object-cover" style={{ objectPosition: "62% 28%" }} />
      </div>
      <div className="billboard-cell tone-brand content-center">
        <Ribbon tone="brand" shape="beranda" run="diam" className="-z-1" />
        <Headline as="h1" id="judul" script={t("script")}>
          {t("title")}
        </Headline>
        <p className="mt-5">{t("summary", { total: destinations.length, orderable: orderableCount() })}</p>
        <div className="mt-6">
          <TripFinder action="sun" />
        </div>
      </div>
      <div className="billboard-cell billboard-photo max-lg:hidden">
        <Image src={photos.lempar} alt="" fill sizes="35vw" quality={90} loading="eager" className="object-cover" style={{ objectPosition: "50% 40%" }} />
      </div>
    </section>
  )
}
