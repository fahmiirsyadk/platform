import { findDestination } from "@rent/catalog"
import { Digits, Ribbon } from "@rent/ui"
import { useTranslations } from "next-intl"
import Image from "next/image"
import type { ReactNode } from "react"
import { hasPhoto, photoOf } from "@/content/photos"
import { useLocal } from "@/i18n/local"
import { PlaceIcon } from "./place-icon"

interface SummaryHeadProps {
  readonly slug: string
  readonly title: string
  readonly text: string
  readonly stamp?: ReactNode
}

export const SummaryHead = ({ slug, title, text, stamp }: SummaryHeadProps) => (
  <header className="summary-head">
    {hasPhoto(slug) ? <Image src={photoOf(slug)} alt="" fill sizes="25rem" className="summary-photo" /> : <Ribbon tone="brand" shape="belok" run="diam" />}
    <PlaceIcon slug={slug} code={findDestination(slug)?.code ?? "ID"} className="summary-mini" />
    <div className="relative min-w-0 pr-28">
      {stamp ? <span className="stamp mb-3 block w-fit">{stamp}</span> : null}
      <p className="display text-lead leading-tight">{title}</p>
      <p className="mt-1 text-small">{text}</p>
    </div>
  </header>
)

interface SummaryFootProps {
  readonly total: number | null
  readonly waiting?: string
  readonly note?: ReactNode
  readonly coupon?: ReactNode
  readonly children?: ReactNode
}

export const SummaryFoot = ({ total, waiting, note, coupon, children }: SummaryFootProps) => {
  const t = useTranslations("chrome.summary")
  const { rupiah } = useLocal()
  return (
    <div className="summary-foot">
      <Ribbon tone="brand" shape="belok" run="diam" />
      {coupon}
      <div className="summary-total flex flex-wrap items-end justify-between gap-x-4">
        <span className="font-semibold">{t("total")}</span>
        <span className="tnum text-right">
          {total === null ? <span>{waiting}</span> : <Digits text={rupiah(total)} className="display text-heading" />}
          {note ? <span className="block text-caption">{note}</span> : null}
        </span>
      </div>
      {children}
    </div>
  )
}
