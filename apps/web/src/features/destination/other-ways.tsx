"use client"

import { findDestination, isBookable, startingPrice } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Inked, keyClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { useLocal } from "@/i18n/local"
import { ProductGlyph } from "@/components/product-object"
import { productKinds, toneFor, useProductWords } from "@/lib/product"

interface OtherWaysProps {
  readonly slug: string
  readonly product: ProductKind
  readonly onPick: (kind: ProductKind) => void
}

export function OtherWays({ slug, product, onPick }: OtherWaysProps) {
  const t = useTranslations("destination.ways")
  const { say, rupiah } = useLocal()
  const { productName, productReason: reasons } = useProductWords()
  const destination = findDestination(slug)
  const kinds = productKinds.filter((kind) => destination?.products.includes(kind) && isBookable(slug, kind))
  if (!destination || kinds.length < 2) return null
  return (
    <section aria-labelledby="cara-lain" className="band-top shell">
      <h2 id="cara-lain" className="display text-heading">
        {t("title", { name: say(destination).name })}
      </h2>
      <ul className="ways swipe mt-6" style={{ "--count": kinds.length } as CSSProperties}>
        {kinds.map((kind) => {
          const here = kind === product
          const from = startingPrice(slug, kind)
          return (
            <Inked as="li" key={kind} tone={toneFor(here)} className="way">
              <ProductGlyph kind={kind} className="way-glyph" />
              <p className="text-small text-ink-soft">{reasons[kind].who}</p>
              <h3 className="display text-lead">{productName[kind]}</h3>
              <ul className="mt-2 grid gap-1.5">
                {reasons[kind].facts.map((fact) => (
                  <li key={fact} className="border-t border-line pt-1.5 text-small">
                    {fact}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
                <p className="tnum text-small">
                  {from
                    ? t.rich(kind === "wifi" ? "fromDay" : "from", {
                        amount: rupiah(from),
                        strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
                      })
                    : t("askPrice")}
                </p>
                {here ? (
                  <span className="rounded-[7px] bg-sun px-2.5 py-1 control text-caption text-ink">{t("viewing")}</span>
                ) : (
                  <button type="button" onClick={() => onPick(kind)} className={keyClass("white", "sm")}>
                    {t("see", { product: productName[kind] })}
                  </button>
                )}
              </div>
            </Inked>
          )
        })}
      </ul>
    </section>
  )
}
