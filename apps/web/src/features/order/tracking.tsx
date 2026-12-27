"use client"

import { booths, findDestination, office } from "@rent/catalog"
import { type IsoDate, type Language, type Order, canReturn } from "@rent/domain"
import { Badge, Headline, Inked, RouteLine } from "@rent/ui"
import { ChevronDownIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { ProductGlyph, ProductObject } from "@/components/product-object"
import { type Local, type Translate, useLocal } from "@/i18n/local"
import { CopyButton } from "./copy-button"
import { useOrderWords } from "./copy"
import { EsimCodes } from "./esim-codes"
import { type StopKey, useJourneyWords } from "./journey"
import { ReturnForm } from "./return-form"

const clocks: Record<Language, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
}

const Part = ({ children }: { readonly children: ReactNode }) => <div className="border-t border-line px-6 py-6 md:px-8">{children}</div>

const Fact = ({ label, children }: { readonly label: string; readonly children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-small text-ink-soft">{label}</dt>
    <dd className="font-semibold wrap-anywhere">{children}</dd>
  </div>
)

function pictureOf(order: Order, key: StopKey): ReactNode {
  const slug = order.selection.destination
  switch (key) {
    case "warehouse":
      return <span className="trail-mascot" />
    case "mailbox":
      return <span className="trail-mascot" data-look="you" />
    case "customer":
      return <ProductObject name="suitcase" />
    case "trip":
      return <PlaceIcon slug={slug} code={findDestination(slug)?.code ?? ""} />
    case "return":
      return <Image src="/art/adegan/kembali.webp" alt="" width={220} height={192} />
  }
}

function pickupFacts({ delivery }: Order, t: Translate<"order.tracking">, { say }: Local): { readonly place: string; readonly hours: string } | undefined {
  if (delivery.method === "office") return { place: t("officePlace", { name: say(office).name, address: office.address }), hours: say(office).hours }
  if (delivery.method !== "booth") return undefined
  const booth = booths.find(({ id }) => id === delivery.boothId)
  return booth ? { place: t("boothPlace", { name: say(booth).name, place: say(booth).place }), hours: say(booth).hours } : undefined
}

function Facts({ order }: { readonly order: Order }) {
  const t = useTranslations("order.tracking")
  const local = useLocal()
  const pickup = order.status === "ready_for_pickup" ? pickupFacts(order, t, local) : undefined
  if (pickup) {
    return (
      <Part>
        <dl className="grid gap-5 md:grid-cols-[1fr_auto] md:gap-10">
          <Fact label={t("pickupPlace")}>{pickup.place}</Fact>
          <Fact label={t("hours")}>{pickup.hours}</Fact>
        </dl>
      </Part>
    )
  }
  const receipt = order.returnProof ? order.returnProof.receipt : order.status === "shipped" ? order.shipment : null
  if (receipt) {
    return (
      <Part>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            <Fact label={order.returnProof ? t("returnReceipt") : t("shipReceipt")}>
              <span className="tnum">{receipt}</span>
            </Fact>
            {order.returnProof ? <Fact label={t("logged")}>{local.formatDate(order.returnProof.date, "day")}</Fact> : null}
          </dl>
          <CopyButton value={receipt} label={t("copyReceipt")} done={t("receiptCopied")} />
        </div>
      </Part>
    )
  }
  return order.returnProof ? (
    <Part>
      <dl>
        <Fact label={t("handed")}>{local.formatDate(order.returnProof.date, "day")}</Fact>
      </dl>
    </Part>
  ) : null
}

const History = ({ order }: { readonly order: Order }) => {
  const t = useTranslations("order.tracking")
  const { language } = useLocal()
  const { statusTitle } = useOrderWords()
  const clock = clocks[language]
  const events = order.events.toReversed()
  const [last] = events
  if (!last) return null
  return (
    <details className="history border-t border-line">
      <summary className="control">
        <span className="flex items-center gap-1.5">
          {t("history")}
          <ChevronDownIcon aria-hidden="true" className="history-mark size-5" strokeWidth={2} absoluteStrokeWidth />
        </span>
        <span className="tnum text-small font-normal text-ink-soft">{t("updated", { time: clock.format(last.at) })}</span>
      </summary>
      <ol className="px-6 pb-5 md:px-8">
        {events.map(({ status, at }) => (
          <li key={at} className="flex items-baseline justify-between gap-6 border-t border-line py-3">
            <span>{status === "awaiting_payment" ? t("placed") : statusTitle(status)}</span>
            <time dateTime={new Date(at).toISOString()} className="tnum shrink-0 text-small text-ink-soft">
              {clock.format(at)}
            </time>
          </li>
        ))}
      </ol>
    </details>
  )
}

export function Tracking({ order, today }: { readonly order: Order; readonly today: IsoDate }) {
  const t = useTranslations("order.tracking")
  const { say } = useLocal()
  const { statusText } = useOrderWords()
  const { headlineOf, journeyOf } = useJourneyWords()
  const { title, script } = headlineOf(order, today)
  const journey = journeyOf(order, today)
  const destination = findDestination(order.selection.destination)
  return (
    <section aria-labelledby="keadaan" className="overflow-clip rounded-board bg-white lift-soft">
      <div className="grid justify-items-start gap-4 px-6 pt-6 pb-7 md:px-8 md:pt-7">
        <div className="flex flex-wrap items-center gap-x-4">
          <Badge tone={order.status === "overdue" ? "alert" : "active"} className="tnum">
            {order.code}
          </Badge>
          <CopyButton value={order.code} label={t("copy")} done={t("copied")} />
        </div>
        {script ? (
          <Headline id="keadaan" as="h1" script={script} className="[--lap:0.02em] max-md:[&>.headline-script]:text-[1em] [&>.headline-script]:whitespace-nowrap">
            {title}
          </Headline>
        ) : (
          <h1 id="keadaan" className="display text-title">
            {title}
          </h1>
        )}
        <p className="max-w-[54ch] text-lead text-ink-soft" aria-live="polite">
          {statusText(order, today)}
        </p>
      </div>
      <EsimCodes esims={order.esims} place={destination ? say(destination).name : t("destination")} locked={order.plan.kind === "esim" && order.status === "issued" && order.esims.length === 0} />
      {journey && order.esims.length > 0 ? (
        <h2 className="px-6 py-5 text-lead font-semibold md:px-8">
          {t("journey")}
        </h2>
      ) : null}
      {journey ? (
        <Inked tone="brand" shape="belok" run="diam" className="overflow-clip px-4 py-8 md:px-6 md:pt-6 md:pb-9">
          <RouteLine label={t("journey")} at={journey.at} stops={journey.stops.map((stop) => ({ ...stop, picture: pictureOf(order, stop.key) }))}>
            <ProductGlyph kind={order.plan.kind} />
          </RouteLine>
        </Inked>
      ) : null}
      <Facts order={order} />
      {canReturn(order.status) ? (
        <Part>
          <ReturnForm order={order} />
        </Part>
      ) : null}
      <History order={order} />
    </section>
  )
}
