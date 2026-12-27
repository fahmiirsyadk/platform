"use client"

import { type Cover, askConsultant, coverFor, findDestination } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Inked, cn } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { ProductGlyph } from "@/components/product-object"
import { Flag } from "@/components/flag"
import { hasMiniature } from "@/components/place-icon"
import { placeOf, useTimeNote } from "@/content/places"
import { useLocal } from "@/i18n/local"
import { productKinds, useProductWords } from "@/lib/product"
import { useClock } from "@/lib/use-clock"
import { usePlacesText } from "./product-choice"

function Local({ slug }: { readonly slug: string }) {
  const t = useTranslations("search.places")
  const { say } = useLocal()
  const { productName } = useProductWords()
  const timeNote = useTimeNote()
  const place = placeOf(slug)
  const time = useClock(place?.zone)
  return place ? t("local", { city: say(place).city, time, note: timeNote(place.zone) }) : (findDestination(slug)?.products.map((kind) => productName[kind]).join(", ") ?? null)
}

const sizes = ["-my-4 size-52", "-mt-4 size-36", "-mt-3 size-30"] as const

interface ProductWaysProps {
  readonly slugs: ReadonlyArray<string>
  readonly onPick: (kind: ProductKind, cover: Cover) => void
}

function ProductWays({ slugs, onPick }: ProductWaysProps) {
  const t = useTranslations("search.places")
  const placesText = usePlacesText()
  const { say } = useLocal()
  const { productName, priceText } = useProductWords()
  const [first] = slugs
  if (!first) return null
  return (
    <ul className="places-ways">
      {productKinds.map((kind) => {
        const cover = coverFor(slugs, kind)
        const body = (
          <>
            <ProductGlyph kind={kind} className="size-9" />
            <span className="where-words">
              <span className="font-head-wide">{productName[kind]}</span>
              {cover ? (
                <span className="tnum text-small">
                  <span className="where-extra">{t("from")} </span>
                  {priceText(cover.from, kind)}
                  {cover.name && slugs.length > 1 ? <span className="where-extra">, {say(cover).name}</span> : null}
                </span>
              ) : (
                <span className="text-small">{slugs.length > 1 ? t("askConsultant") : t("askPrice")}</span>
              )}
            </span>
            <ArrowRightIcon aria-hidden="true" className="where-extra size-5 shrink-0 transition-[translate] duration-150 ease-out group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
          </>
        )
        return (
          <li key={kind}>
            {cover || slugs.length === 1 ? (
              <button type="button" onClick={() => onPick(kind, cover ?? { slug: first, from: 0, plans: [] })} className="inked where-pick group tone-paper">
                {body}
              </button>
            ) : (
              <a href={askConsultant(t("askAll", { places: placesText(slugs), product: productName[kind] }))} target="_blank" rel="noreferrer" className="inked where-pick group tone-paper">
                {body}
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )
}

interface PlacesSideProps extends ProductWaysProps {
  readonly className?: string
}

export function PlacesSide({ slugs, onPick, className }: PlacesSideProps) {
  const t = useTranslations("search.places")
  const placesText = usePlacesText()
  const [first] = slugs
  if (!first) return null
  const names = placesText(slugs)
  return (
    <aside aria-label={t("aside", { names })} className={cn("places-side", className)}>
      <Inked tone="brand" shape="belok" run="diam" className="places-sky">
        <div key={slugs.join()} className="line-in grid justify-items-center">
          <div className="places-row">
            {slugs.map((slug) =>
              hasMiniature(slug) ? (
                <Image key={slug} src={`/places/${slug}-besar.webp`} alt="" width={880} height={880} sizes="220px" className={cn("mini-white object-contain", sizes[slugs.length - 1])} />
              ) : (
                <Flag key={slug} code={findDestination(slug)?.code ?? ""} className={slugs.length === 1 ? "my-8 w-28" : "mx-2 my-6 w-18"} />
              ),
            )}
          </div>
          <p className="display text-lead text-balance">{names}</p>
          {slugs.length === 1 ? (
            <p className="places-local tnum text-small text-ink-soft">
              <Local slug={first} />
            </p>
          ) : null}
        </div>
      </Inked>
      <ProductWays slugs={slugs} onPick={onPick} />
    </aside>
  )
}
