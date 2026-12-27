import type { Destination } from "@rent/domain"
import { Headline, cn } from "@rent/ui"
import { ArrowLeftIcon } from "lucide-react"
import Image from "next/image"
import { Link } from "@/i18n/navigation"
import { useLocal } from "@/i18n/local"
import { useTranslations } from "next-intl"
import { type CSSProperties, ViewTransition } from "react"
import { Flag } from "@/components/flag"
import { hasMiniature } from "@/components/place-icon"
import { hasPhoto, photoOf, photos } from "@/content/photos"
import { kmFromJakarta, placeOf } from "@/content/places"
import { offersFrom } from "@/lib/prices"
import { useProductWords } from "@/lib/product"
import { LocalTime, ProductFrom, ProductRibbon } from "./head-parts"

export function DestinationHead({ destination }: { readonly destination: Destination }) {
  const { slug, code, products } = destination
  const t = useTranslations("destination.head")
  const { say, listEither } = useLocal()
  const { productName } = useProductWords()
  const named = say(destination)
  const place = placeOf(slug)
  return (
    <section aria-labelledby="judul" className="billboard billboard-low" style={{ "--columns": "1.15fr 1fr" } as CSSProperties}>
      <div className="billboard-cell tone-brand content-between gap-3 lg:gap-10">
        <ProductRibbon />
        <Link href="/destinasi" transitionTypes={["kembali"]} className="inline-flex min-h-11 items-center gap-2 justify-self-start text-small font-semibold underline-offset-6 hover:underline">
          <ArrowLeftIcon aria-hidden="true" className="size-4" strokeWidth={2} absoluteStrokeWidth />
          {t("back")}
        </Link>
        <div>
          <Headline as="h1" id="judul" script={t("script", { name: named.name })}>
            {t("title")}
          </Headline>
          <p className="tnum mt-4 max-w-[46ch] lg:mt-6">
            {place ? (
              t.rich("local", {
                city: say(place).city,
                km: kmFromJakarta(place.at),
                now: () => <LocalTime zone={place.zone} />,
              })
            ) : (
              t("kinds", { list: listEither(products.map((kind) => productName[kind])), name: named.name })
            )}
            <ProductFrom from={offersFrom(slug)} />
          </p>
        </div>
      </div>
      <div className="billboard-cell billboard-photo bg-fog">
        {hasPhoto(slug) ? (
          <ViewTransition name={`foto-${slug}`} share="morph" default="none">
            <span className="absolute inset-0 block overflow-clip">
              <Image src={photoOf(slug)} alt="" fill loading="eager" fetchPriority="high" sizes="(width < 1024px) 100vw, 48vw" quality={90} className="object-cover" />
            </span>
          </ViewTransition>
        ) : (
          <Image src={photos.lempar} alt="" fill loading="eager" fetchPriority="high" sizes="(width < 1024px) 100vw, 48vw" quality={90} className="object-cover" style={{ objectPosition: "50% 42%" }} />
        )}
        <ViewTransition name={`mini-${slug}`} share="morph" default="none">
          <span className={cn("absolute block", hasMiniature(slug) ? "right-4 bottom-1 w-36 lg:bottom-2 lg:w-52" : "right-6 bottom-6")}>
            {hasMiniature(slug) ? <Image src={`/places/${slug}-besar.webp`} alt="" width={880} height={880} loading="eager" sizes="(width < 1024px) 144px, 208px" className="size-full object-contain" /> : <Flag code={code} className="w-32" />}
          </span>
        </ViewTransition>
      </div>
    </section>
  )
}
