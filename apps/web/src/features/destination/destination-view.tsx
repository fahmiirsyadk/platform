"use client"

import { courierWorkingDays, findDestination, isBookable, questionsAbout } from "@rent/catalog"
import { type Plan, deliveryOptions, rentalDays, rentalRules } from "@rent/domain"
import { Button, BuyBar, Digits, FactList, Hint, QuestionList, Segmented, StepTitle, Steps, cn } from "@rent/ui"
import { MailIcon, RotateCcwIcon, ShieldCheckIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { SummaryFoot, SummaryHead } from "@/components/summary"
import { hasPhoto, photos } from "@/content/photos"
import { NoPlan } from "@/features/booking/no-plan"
import { AreaSection } from "@/features/booking/area-picker"
import { PlanPicker } from "@/features/booking/plan-picker"
import { ProductShelf } from "@/features/booking/product-tabs"
import { CouponBox } from "@/features/booking/coupon-box"
import { bookingOf, tripAtom, tripQuery, withPlan } from "@/features/booking/state"
import { TripFields } from "@/features/booking/trip-fields"
import { AddToCart } from "@/features/cart/cart"
import { SectionTitle } from "@/features/home/section-title"
import { type Translate, useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { type Os, osOptions, useInstallSteps } from "@/lib/esim-steps"
import { useProductWords } from "@/lib/product"
import { useBuyBar } from "@/lib/use-buy-bar"
import { useGo } from "@/lib/use-go"
import { useToday } from "@/lib/use-today"
import { AskCard } from "./ask-card"
import { OtherWays } from "./other-ways"
import { PickupBoard } from "./pickup-board"

const installFirst: Readonly<Record<string, "china" | "turkey">> = {
  china: "china",
  turkey: "turkey",
}

function factsFor(t: Translate<"destination">, slug: string, plan: Plan | undefined) {
  if (!plan || plan.kind === "wifi") return null
  const slower = plan.data === "daily" ? [{ text: t("facts.dailySlower"), ok: true }] : []
  if (plan.kind === "sim") {
    return [
      { text: t("facts.simReady"), ok: true },
      { text: t("facts.sim3in1"), ok: true },
      { text: t("facts.noId"), ok: true },
      { text: t("facts.hotspot"), ok: true },
      ...slower,
      { text: t("facts.noPhoneSms"), ok: false },
    ]
  }
  return [
    { text: t("facts.noId"), ok: true },
    { text: plan.hotspotGb ? t("facts.hotspotUpTo", { gb: String(plan.hotspotGb) }) : t("facts.hotspot"), ok: true },
    ...slower,
    { text: t("facts.oneQr"), ok: false },
    plan.tier === "max" ? { text: t("facts.topUp"), ok: true } : { text: t("facts.noTopUp"), ok: false },
    ...(plan.tier === "ultra" ? [{ text: t("facts.noLiveQuota"), ok: false }] : [{ text: t("facts.noPhoneSms"), ok: false }]),
    ...(installFirst[slug] ? [{ text: t(`facts.install.${installFirst[slug]}`), ok: false }] : []),
  ]
}

export function DestinationView({ slug }: { readonly slug: string }) {
  const { router, going, go } = useGo()
  const t = useTranslations("destination")
  const { say, formatDate, rupiah } = useLocal()
  const { productName, productUnit, productFor, planLabel, countUnits } = useProductWords()
  const [stored, setTrip] = useAtom(tripAtom)
  const trip = stored.destination === slug ? stored : { ...stored, destination: slug, planId: null }
  const { price, plan, units, perPerson, missing } = bookingOf(withPlan(trip))
  const next = `/pesan${tripQuery(withPlan(trip))}`
  const settled = useRef(false)
  const linked = useRef(false)
  useLayoutEffect(() => {
    if (!linked.current) {
      linked.current = true
      const query = new URLSearchParams(window.location.search)
      const kind = query.get("produk")
      if (kind === "wifi" || kind === "esim" || kind === "sim") {
        settled.current = true
        setTrip({ ...trip, product: kind, planId: query.get("paket"), end: kind === "wifi" ? trip.end : null })
        return
      }
    }
    if (stored.destination === slug) settled.current = true
    else if (!settled.current) setTrip(trip)
    else if (stored.destination) router.push(`/ke/${stored.destination}`, { scroll: false })
  })

  useEffect(() => {
    if (stored.destination !== slug) return
    const query = new URLSearchParams()
    if (stored.planId || stored.product !== "wifi") query.set("produk", stored.product)
    if (stored.planId) query.set("paket", stored.planId)
    const address = `${window.location.pathname}${query.size > 0 ? `?${query}` : ""}`
    if (address !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", address)
  }, [slug, stored.destination, stored.product, stored.planId])

  useEffect(() => {
    if (!missing) router.prefetch(next)
  }, [missing, next, router])

  const destination = findDestination(slug)
  const { product } = trip
  const today = useToday()
  const facts = factsFor(t, slug, plan)
  const [picking, setPicking] = useState(false)
  const [os, setOs] = useState<Os>("iphone")
  const { button, shown } = useBuyBar("pesan", destination !== undefined && isBookable(slug, product))
  const installSteps = useInstallSteps(os, destination ? say(destination).name : "")
  if (!destination) return null

  const named = say(destination)
  const bookable = isBookable(slug, product)
  const unitCount = units > 0 ? units : Math.max(1, product === "wifi" ? Math.ceil(trip.people / 5) : trip.people)
  const saving = -(price?.lines.find((line) => line.code === "discount")?.amount ?? 0)
  const days = trip.start && trip.end ? rentalDays(trip.start, trip.end) : null
  const byCourier = !today || deliveryOptions(product, today, trip.start ?? undefined, courierWorkingDays).includes("courier")
  const message = trip.start
    ? t("view.messageOnDate", { place: named.name, date: formatDate(trip.start, "short"), people: trip.people, product: productName[product] })
    : t("view.message", { place: named.name, people: trip.people, product: productName[product] })
  const openEmail = { title: t("openEmail.title"), text: t("openEmail.text") }
  const howTo = {
    wifi: [
      { title: t("howTo.wifi.pick.title"), text: t("howTo.wifi.pick.text") },
      { title: t("howTo.wifi.receive.title"), text: t("howTo.wifi.receive.text") },
      { title: t("howTo.wifi.turnOn.title"), text: t("howTo.wifi.turnOn.text") },
      { title: t("howTo.wifi.return.title"), text: t("howTo.wifi.return.text") },
    ],
    esim: [
      { title: t("howTo.esim.pick.title"), text: t("howTo.esim.pick.text") },
      { title: t("howTo.esim.receive.title"), text: t("howTo.esim.receive.text") },
      { title: t("howTo.esim.install.title"), text: t("howTo.esim.install.text") },
      { title: t("howTo.esim.online.title"), text: t("howTo.esim.online.text") },
    ],
    sim: [
      { title: t("howTo.sim.pick.title"), text: t("howTo.sim.pick.text", { days: rentalRules.leadDays }) },
      { title: t("howTo.sim.delivered.title"), text: t("howTo.sim.delivered.text") },
      { title: t("howTo.sim.fly.title"), text: t("howTo.sim.fly.text") },
      { title: t("howTo.sim.keep.title"), text: t("howTo.sim.keep.text") },
    ],
  }
  const steps = product === "esim" ? [openEmail, ...installSteps] : howTo[product]
  const action = !missing ? t("action.pay") : t(`action.${missing}`)
  const people = product === "wifi" || !hasPhoto(slug) ? { src: photos.meja, focus: "50% 45%" } : { src: photos.lempar, focus: "50% 40%" }
  const manyUnits = units > 1 ? countUnits(product, units) : null
  const buyNote = price
    ? price.deposit > 0
      ? t("view.depositIncluded")
      : countUnits(product, unitCount)
    : plan?.kind === "wifi"
      ? manyUnits
        ? t("view.perDayUnits", { units: manyUnits })
        : t("view.perDay")
      : (manyUnits ?? undefined)

  const checkout = () => {
    if (missing === "when") {
      setPicking(true)
      document.getElementById("langkah-tanggal")?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    if (missing === "plan") {
      document.getElementById("langkah-paket")?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    go(next)
  }

  return (
    <>
      <section id="pesan" aria-label={t("view.orderLabel")} className={cn("shell mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-10", bookable && "lg:grid-cols-[minmax(0,1fr)_24.5rem] lg:gap-14")}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <ProductShelf
            value={product}
            onValueChange={(kind) => setTrip({ ...trip, product: kind, planId: null, end: kind === "wifi" ? trip.end : null })}
            solo
          />

          {bookable ? (
            <>
              <div id="langkah-tanggal" className="pt-4">
                <StepTitle n={1} title={product === "esim" ? t("view.people") : t("view.whenPeople")} />
                <div className="mt-5">
                  <TripFields open={picking} onOpenChange={setPicking} />
                </div>
              </div>

              <div id="langkah-paket" className="mt-8">
                <PlanPicker slug={slug} title={<StepTitle n={2} title={t("view.plan")} />} start />
                {facts ? (
                  <section aria-labelledby="sebelum-beli" className="before-buy">
                    <h3 id="sebelum-beli" className="display text-lead">
                      {t("view.beforeBuy")}
                    </h3>
                    <FactList items={facts} />
                  </section>
                ) : null}
              </div>

            </>
          ) : (
            <NoPlan slug={slug} product={product} />
          )}
        </div>

        {bookable ? (
        <aside aria-label={t("view.summaryLabel")} className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-32">
          <div className="summary tone-brand lift-board">
            <SummaryHead slug={slug} title={productFor(product, named.name)} text={plan ? planLabel(plan) : t("view.pickPlanFirst")} />
            <dl className="grid gap-3 px-6 pt-3 pb-5 text-small">
              {product !== "esim" ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">{product === "wifi" ? t("view.rent") : t("view.departure")}</dt>
                  <dd className="tnum text-right font-medium">
                    {trip.start ? (trip.end ? t("view.range", { from: formatDate(trip.start, "short"), to: formatDate(trip.end, "short"), days: days ?? 0 }) : formatDate(trip.start, "short")) : t("view.notChosen")}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">{t("view.quantity")}</dt>
                <dd className="tnum text-right font-medium">{t("view.amount", { units: countUnits(product, unitCount), people: trip.people })}</dd>
              </div>
              {price ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">{t("view.subtotal")}</dt>
                    <dd className="tnum text-right font-medium">{rupiah(price.total + saving - price.deposit)}</dd>
                  </div>
                  {price.deposit > 0 ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-ink-soft">
                        <Hint text={t("view.depositHint")}>{t("view.deposit")}</Hint>
                      </dt>
                      <dd className="tnum text-right font-medium">{rupiah(price.deposit)}</dd>
                    </div>
                  ) : null}
                </>
              ) : null}
            </dl>

            <SummaryFoot total={price?.total ?? null} waiting={missing === "when" ? t("view.waitWhen") : t("view.waitPlan")} note={price && perPerson ? t("view.perPerson", { amount: rupiah(perPerson) }) : null} coupon={<CouponBox trip={withPlan(trip)} onChange={(coupons) => setTrip({ ...trip, coupons })} />}>
              <div className="grid gap-2">
                <Button ref={button} tone="sun" size="lg" busy={going && t("view.opening")} onClick={checkout} className="w-full">
                  {action}
                </Button>
                <AddToCart trip={withPlan(trip)} onMissing={checkout} />
              </div>
            </SummaryFoot>
          </div>
          <ul className="assure px-1">
            <li>
              <ShieldCheckIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
              {t("view.assureOnline")}
            </li>
            <li>
              {product === "esim" ? <MailIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth /> : <RotateCcwIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />}
              {product === "esim" ? t("view.assureQr") : t("view.assureCancel", { unit: productUnit[product] })}
            </li>
          </ul>
        </aside>
        ) : null}
      </section>

      {bookable ? <AreaSection slug={slug} /> : null}

      {bookable ? (
        <OtherWays
          slug={slug}
          product={product}
          onPick={(kind) => {
            setTrip({ ...trip, product: kind, planId: null, end: kind === "wifi" ? trip.end : null })
            document.getElementById("pesan")?.scrollIntoView({ behavior: "smooth", block: "start" })
          }}
        />
      ) : null}

      {bookable && product !== "esim" ? <PickupBoard product={product} byCourier={byCourier} /> : null}

      <section aria-labelledby="cara-pakai" className="band-top shell">
        <SectionTitle
          id="cara-pakai"
          script={t("view.thenGo")}
          aside={
            product === "esim" ? (
              <Segmented<Os>
                label={t("view.systemLabel")}
                value={os}
                onValueChange={setOs}
                options={osOptions}
              />
            ) : undefined
          }
        >
          {t("view.fourSteps")}
        </SectionTitle>
        <div className="mt-8">
          <Steps
            key={`${product}-${os}`}
            items={steps}
            photo={<Image src={people.src} alt="" fill sizes="(width < 1024px) 100vw, 40vw" className="object-cover" style={{ objectPosition: people.focus }} />}
          />
        </div>
      </section>

      <section aria-labelledby="tanya" className="band-top shell grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:sticky lg:top-32">
          <SectionTitle id="tanya">{t("view.questions")}</SectionTitle>
          <AskCard place={named.name} message={message} />
        </div>
        <QuestionList key={product} items={questionsAbout(product).map((item) => say(item))} />
      </section>

      {bookable && plan ? (
        <BuyBar
          shown={shown && !picking}
          title={planLabel(plan)}
          price={price ? <Digits text={rupiah(price.total)} /> : plan.kind === "wifi" ? rupiah(plan.pricePerDay * units) : rupiah(plan.price * units)}
          note={buyNote}
        >
          <Button tone="brand" busy={going && t("view.opening")} onClick={checkout}>
            {action}
          </Button>
        </BuyBar>
      ) : null}
    </>
  )
}
