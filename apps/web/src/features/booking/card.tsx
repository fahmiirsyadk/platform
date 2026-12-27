"use client"

import { findDestination } from "@rent/catalog"
import { type ProductKind, rentalDays } from "@rent/domain"
import { Button, Digits, Hint, Mascot, type MascotMood, Sheet, cn, keyClass, spring, textLinkClass } from "@rent/ui"
import { ArrowRightIcon, CalendarDaysIcon, ChevronDownIcon, GaugeIcon, MapPinIcon, UsersIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { AnimatePresence, LazyMotion } from "motion/react"
import * as m from "motion/react-m"
import { useLocal } from "@/i18n/local"
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { ProductObject } from "@/components/product-object"
import { useAtom, useAtomValue } from "@/lib/atoms"
import { loadMotion } from "@/lib/load-motion"
import { useProductWords } from "@/lib/product"
import { useGo } from "@/lib/use-go"
import { PlanStep, WhenPanel, WherePanel, WhoPanel, usePanelsReady } from "./lazy-panels"
import { DayObject, WhenPair } from "./when-field"
import { ProductShelf, ProductTabs } from "./product-tabs"
import { type Step, bookingAtom, stepAtom, stepsFor, tripAtom, tripQuery, withPlan } from "./state"

const label = { where: "label.where", when: "label.when", who: "label.who", plan: "label.plan" } as const
const question = { where: "question.where", when: "question.when", who: "question.who", plan: "question.plan" } as const

function Unfold({ id, name, children }: { readonly id: string; readonly name: string; readonly children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    const element = inner.current
    if (!element) return
    setHeight(element.offsetHeight)
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <m.div
      id={id}
      role="region"
      tabIndex={-1}
      aria-label={name}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height, opacity: 1 }}
      exit={{ height: 0, opacity: 0, transition: { ...spring.small, opacity: { duration: 0.1 } } }}
      transition={{ ...spring.base, opacity: { duration: 0.25, delay: 0.06 } }}
      className="step-panel"
    >
      <div ref={inner}>{children}</div>
    </m.div>
  )
}

const phone = "(width < 48rem)"
const wide = "(width >= 64rem)"

function isolate(inside: HTMLElement): () => void {
  const silenced: Array<HTMLElement> = []
  for (let node: HTMLElement | null = inside; node && node !== document.body; node = node.parentElement)
    for (const other of node.parentElement?.children ?? [])
      if (other !== node && other instanceof HTMLElement && !other.inert) {
        other.inert = true
        silenced.push(other)
      }
  return () => {
    for (const element of silenced) element.inert = false
  }
}

interface BookingCardProps {
  readonly layout?: "card" | "bar"
  readonly className?: string
}

const stepIcons = { where: MapPinIcon, when: CalendarDaysIcon, who: UsersIcon, plan: GaugeIcon } as const

const StepIcon = ({ name, done }: { readonly name: Step; readonly done: boolean }) => {
  const Icon = stepIcons[name]
  return <Icon aria-hidden="true" data-done={done || undefined} className="size-5" strokeWidth={1.75} absoluteStrokeWidth />
}

export function BookingCard({ layout = "card", className }: BookingCardProps) {
  const t = useTranslations("booking.card")
  const { formatDate, rupiah, say } = useLocal()
  const { planLabel } = useProductWords()
  const { going, go: open } = useGo()
  const [trip, setTrip] = useAtom(tripAtom)
  const [step, setStep] = useAtom(stepAtom)
  const { price, plan, perPerson, missing } = useAtomValue(bookingAtom)
  const root = useRef<HTMLDivElement>(null)
  usePanelsReady({ where: true })
  const [checking, setChecking] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [manualMood, setManualMood] = useState<MascotMood | null>(null)
  const id = useId()
  const searching = layout === "bar"
  const steps = searching ? stepsFor(trip.product).filter((name) => name === "where" || name === "when") : stepsFor(trip.product)
  const destination = trip.destination ? findDestination(trip.destination) : undefined
  const answered = (from: Step) => setStep(steps[steps.indexOf(from) + 1] ?? null)

  const mascotMoods: ReadonlyArray<MascotMood> = ["cycle", "focus", "split", "chat", "sleep", "happy"]
  const autoMood: MascotMood = switching ? "split" : step ? "focus" : trip.coupons.length > 0 || (destination && trip.start) ? "happy" : "cycle"
  const activeMood = manualMood ?? autoMood

  useEffect(() => {
    if (!switching) return
    const t = setTimeout(() => setSwitching(false), 1800)
    return () => clearTimeout(t)
  }, [switching])

  const close = useCallback(() => {
    const head = root.current?.querySelector<HTMLElement>("[aria-expanded=true]")
    setStep(null)
    requestAnimationFrame(() => requestAnimationFrame(() => head?.focus({ preventScroll: true })))
  }, [setStep])

  useEffect(() => {
    document.documentElement.toggleAttribute("data-booking", step !== null)
    if (!step) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    const outside = (event: PointerEvent) => {
      if (layout === "bar" && matchMedia(wide).matches && event.target instanceof Node && !root.current?.contains(event.target)) setStep(null)
    }
    document.addEventListener("keydown", escape)
    document.addEventListener("pointerdown", outside)

    const panel = root.current?.querySelector<HTMLElement>("[data-active] > .step-panel")
    const restore = panel && matchMedia(phone).matches ? isolate(panel) : undefined
    if (panel && restore) {
      panel.setAttribute("role", "dialog")
      panel.setAttribute("aria-modal", "true")
      if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
    }
    const reveal = () => {
      const bar = root.current?.getBoundingClientRect()
      const open = root.current?.querySelector<HTMLElement>("[data-active] > .step-panel")
      const content = open?.firstElementChild
      if (layout !== "bar" || !bar || !open || !(content instanceof HTMLElement) || !matchMedia(wide).matches) return
      const hidden = open.getBoundingClientRect().top + content.offsetHeight + 20 - innerHeight
      const room = bar.top - 88
      if (hidden > 4 && room > 4) scrollBy({ top: Math.min(hidden, room), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
    }
    const lift = setTimeout(reveal, 60)
    return () => {
      clearTimeout(lift)
      document.removeEventListener("keydown", escape)
      document.removeEventListener("pointerdown", outside)
      document.documentElement.removeAttribute("data-booking")
      restore?.()
    }
  }, [step, setStep, close, layout])

  const values: Record<Step, string | null> = {
    where: destination ? say(destination).name : null,
    when: trip.start ? (trip.end ? t("range", { start: formatDate(trip.start, "short"), end: formatDate(trip.end, "short"), days: rentalDays(trip.start, trip.end) }) : formatDate(trip.start, "short")) : null,
    who: t("people", { count: trip.people }),
    plan: plan ? planLabel(plan) : null,
  }

  const saving = -(price?.lines.find((line) => line.code === "discount")?.amount ?? 0)
  const change = (product: ProductKind) => {
    if (product !== trip.product) {
      setManualMood(null)
      setSwitching(true)
    }
    setTrip({ ...trip, product, planId: null, end: product === "wifi" ? trip.end : null })
  }
  const next = step ? steps[steps.indexOf(step) + 1] : undefined
  const go = () => {
    if (step === "who" && next) return setStep(next)
    if (searching) {
      if (missing === "where" || missing === "when") return setStep(missing)
      setStep("plan")
      return open(`/ke/${trip.destination}`)
    }
    if (missing) return setStep(missing)
    open(`/pesan${tripQuery(withPlan(trip))}`)
  }

  const dockBody = (
    <section aria-label={t("section")} className={cn("dock", "rounded-dock bg-white lift-board", searching && "dock-bar")}>
      {searching ? (
        <ProductShelf value={trip.product} onValueChange={change} />
      ) : (
        <div className="booking-tabs">
          <ProductTabs value={trip.product} onValueChange={change} />
        </div>
      )}
      <div className="booking-steps">
        {steps.map((name) => {
          const active = step === name
          const value = values[name]
          return (
            <div key={name} data-active={active || undefined} data-step={name} className="step">
              <button
                type="button"
                aria-expanded={active}
                aria-controls={`${id}-${name}`}
                onClick={() => setStep(active ? null : name)}
                className={cn(searching ? "min-h-17" : "min-h-15 px-3", "step-head group flex w-full cursor-pointer items-center gap-3 rounded text-left")}
              >
                {searching ? (
                  <span aria-hidden="true" className="step-mark">
                    {name === "where" && destination ? (
                      <PlaceIcon key={destination.slug} slug={destination.slug} code={destination.code} order={0} centered className="w-16" />
                    ) : name === "when" ? (
                      <DayObject date={trip.start} />
                    ) : (
                      <ProductObject name="suitcase" />
                    )}
                  </span>
                ) : (
                  <span className="step-icon">
                    <StepIcon name={name} done={Boolean(value) && !active} />
                  </span>
                )}
                {searching && name === "when" && trip.product === "wifi" ? (
                  <WhenPair start={trip.start} end={trip.end} />
                ) : (
                  <span className="grid min-w-0 flex-1">
                    <span className={cn("truncate", searching ? "control" : active || value ? "font-semibold" : "font-medium text-ink")}>{active ? t(question[name]) : (value ?? t(question[name]))}</span>
                    {searching || (value && !active) ? <span className="-order-1 text-caption text-ink-soft">{t(label[name])}</span> : null}
                  </span>
                )}
                {!searching && name === "where" && destination && !active ? <PlaceIcon key={destination.slug} slug={destination.slug} code={destination.code} order={0} className="-my-2 w-14" /> : null}
                <ChevronDownIcon aria-hidden="true" className={cn("step-arrow size-5 text-ink-soft transition-[rotate] duration-250 ease-stop", active && "rotate-180")} strokeWidth={2} absoluteStrokeWidth />
              </button>
              <LazyMotion features={loadMotion} strict>
                <AnimatePresence initial={false}>
                  {active ? (
                    <Unfold key={name} id={`${id}-${name}`} name={t(label[name])}>
                      <div className="flex items-center justify-between border-b border-line px-5 py-2 md:hidden">
                        <p className="font-semibold">{t(question[name])}</p>
                        <button type="button" onClick={close} className="min-h-11 rounded px-2 text-ink-soft">
                          {t("close")}
                        </button>
                      </div>
                      <div className="step-body @container">
                        {name === "where" ? <WherePanel onAnswered={answered} /> : null}
                        {name === "when" ? <WhenPanel onAnswered={answered} /> : null}
                        {name === "who" ? <WhoPanel /> : null}
                        {name === "plan" ? <PlanStep /> : null}
                      </div>
                      {name === "who" || name === "plan" ? (
                        <div className="step-foot md:hidden">
                          <Button tone="brand" size="lg" busy={going && t("opening")} onClick={go} className="w-full">
                            {name === "plan" && price ? t("order", { amount: rupiah(price.total) }) : t("next")}
                          </Button>
                        </div>
                      ) : null}
                    </Unfold>
                  ) : null}
                </AnimatePresence>
              </LazyMotion>
            </div>
          )
        })}
      </div>
      {trip.product === "esim" ? (
        <div className="booking-extra">
          <button
            type="button"
            onClick={() => setChecking(true)}
            className={textLinkClass("px-3 text-small")}
          >
            {t("esimAsk")}
          </button>
          <Sheet open={checking} onOpenChange={setChecking} title={t("esimTitle")} description={t("esimDesc")}>
            <p className="tnum rounded bg-fog py-6 text-center text-title font-semibold">*#06#</p>
            <p>{t("esimBody")}</p>
            <button
              type="button"
              onClick={() => {
                setChecking(false)
                setTrip({ ...trip, product: "sim", planId: null })
              }}
              className={keyClass("white", "md")}
            >
              {t("esimSim")}
            </button>
          </Sheet>
        </div>
      ) : null}
      <div className="booking-go">
        <Button tone="brand" size="lg" busy={going && t("opening")} onClick={go} className="group w-full">
          {price && !searching ? (
            <span className="grid leading-tight">
              <span className="text-caption font-medium">{saving ? <s className="opacity-60">{rupiah(price.total + saving)}</s> : t("orderNow")}</span>
              <Digits text={rupiah(price.total)} className="text-lead" />
            </span>
          ) : searching ? (
            t("check")
          ) : step ? (
            t("next")
          ) : (
            t("check")
          )}
          <ArrowRightIcon aria-hidden="true" className="size-5 transition-[translate] duration-250 ease-stop group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
        </Button>
      </div>
      {price && perPerson && !searching ? (
        <div className="booking-sum tnum text-small text-ink-soft" aria-live="polite">
          {price.deposit ? (
            t.rich("perPersonDeposit", { amount: rupiah(perPerson), deposit: rupiah(price.deposit), hint: (chunks) => <Hint text={t("depositNote")}>{chunks}</Hint> })
          ) : (
            t("perPerson", { amount: rupiah(perPerson) })
          )}
        </div>
      ) : null}
    </section>
  )

  return (
    <div id="pesan" ref={root} data-product={trip.product} className={cn("booking", layout === "bar" && "booking-bar", className)}>
      {searching ? <div aria-hidden="true" data-open={step !== null || undefined} onClick={() => setStep(null)} className="dock-scrim" /> : null}
      <div className="relative z-2 w-full">
        {searching ? (
          <button
            type="button"
            onClick={() => {
              const idx = mascotMoods.indexOf(activeMood)
              setManualMood(mascotMoods[(idx + 1) % mascotMoods.length] ?? "cycle")
            }}
            aria-label={t("mascot")}
            className="dock-mascot"
          >
            <Mascot mood={activeMood} size={56} />
          </button>
        ) : null}
        {dockBody}
      </div>
    </div>
  )
}
