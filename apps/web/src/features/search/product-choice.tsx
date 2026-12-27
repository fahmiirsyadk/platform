"use client"

import { askConsultant, type Cover, coverFor, findDestination } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { textLinkClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { ProductGlyph } from "@/components/product-object"
import { useLocal } from "@/i18n/local"
import { productKinds, useProductWords } from "@/lib/product"

export const usePlacesText = () => {
  const { listAll, say } = useLocal()
  return (slugs: ReadonlyArray<string>) => listAll(slugs.map((slug) => {
    const destination = findDestination(slug)
    return destination ? say(destination).name : slug
  }))
}

interface ProductChoiceProps {
  readonly slugs: ReadonlyArray<string>
  readonly onChoose: (kind: ProductKind, cover: Cover) => void
}

export function ProductChoice({ slugs, onChoose }: ProductChoiceProps) {
  const t = useTranslations("search.choice")
  const { rupiah, say } = useLocal()
  const placesText = usePlacesText()
  const { productName, productReason } = useProductWords()
  const places = placesText(slugs)
  return (
    <ul className="choose-ways">
      {productKinds.map((kind) => {
        const cover = coverFor(slugs, kind)
        const { who, facts } = productReason[kind]
        const body = (
          <>
            <ProductGlyph kind={kind} className="choose-glyph" />
            <span className="min-w-0 flex-1">
              <span className="block text-small text-ink-soft">{who}</span>
              <span className="display block text-lead">{productName[kind]}</span>
              <span className="mt-1 block text-small">{facts[0]}</span>
              {cover ? (
                <span className="tnum mt-2 block text-small">
                  {t.rich(kind === "wifi" ? "fromDay" : "from", { price: rupiah(cover.from), strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}
                  {cover.name && slugs.length > 1 ? <span className="text-ink-soft">{t("plan", { name: say(cover).name ?? cover.name })}</span> : null}
                </span>
              ) : (
                <span className="mt-2 block text-small text-ink-soft">{slugs.length > 1 ? t("noOne") : t("viaConsultant")}</span>
              )}
            </span>
          </>
        )
        return (
          <li key={kind}>
            {cover ? (
              <button type="button" onClick={() => onChoose(kind, cover)} className="choose-way group">
                {body}
                <ArrowRightIcon aria-hidden="true" className="size-5 shrink-0 self-center text-brand-ink transition-[translate] duration-150 ease-out group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
              </button>
            ) : (
              <div className="choose-way" data-disabled="">
                {body}
                <a href={askConsultant(t("askAll", { places, product: productName[kind] }))} target="_blank" rel="noreferrer" className={textLinkClass("shrink-0 self-center text-small text-ink")}>
                  {t("askConsultant")}
                </a>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
