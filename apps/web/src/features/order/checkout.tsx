"use client"

import { booths, courierWorkingDays, findDestination, office } from "@rent/catalog"
import { type Address, Customer, type Delivery, type PaymentMethod, RefundAccount, addDays, deliveryOptions, pickupDates, pickupTimes, quoteFor, rentalRules } from "@rent/domain"
import { Alert, Button, BuyBar, CheckField, type Choice, ChoicePanels, Chips, DigitsField, Headline, HourPicker, StepTitle, SelectField, TextField, textLinkClass } from "@rent/ui"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Building2Icon, CreditCardIcon, LandmarkIcon, PlaneTakeoffIcon, QrCodeIcon, StoreIcon, TruckIcon, WalletIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { Link, useRouter } from "@/i18n/navigation"
import { type Translate, useLocal } from "@/i18n/local"
import { useRef } from "react"
import { EsimDevices } from "@/components/esim-devices"
import { Flag } from "@/components/flag"
import { PayLogo, PayLogos, hasLogo } from "@/components/pay-logo"
import { knownCustomer, useCurrentAccount } from "@/features/account/current"
import { CouponBox } from "@/features/booking/coupon-box"
import { type Trip, bookingOf, tripAtom, tripQuery } from "@/features/booking/state"
import { cartAtom, loadCart, removeFromCart } from "@/features/cart/state"
import { createOrderAtom, errorOf, forAccount, paymentMethodsAtom } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { type Problems, useForm, useProblems } from "@/lib/form"
import { useProductWords } from "@/lib/product"
import { banks, otherBank } from "@/content/provinces"
import { useBuyBar } from "@/lib/use-buy-bar"
import { useToday } from "@/lib/use-today"
import { AddressPicker } from "./address"
import { useOrderWords } from "./copy"
import { localDigits, phone, phoneGroups } from "./phone"
import { Ticket } from "./ticket"

interface Values {
  readonly coupons: ReadonlyArray<string>
  readonly method: string
  readonly day: string | null
  readonly hour: string
  readonly address: Address | null
  readonly name: string
  readonly email: string
  readonly whatsapp: string
  readonly ready: boolean
  readonly payment: PaymentMethod
  readonly bank: string
  readonly bankName: string
  readonly number: string
  readonly owner: string
}

const customerOf = ({ name, email, whatsapp }: Values): Customer => ({ name, email, whatsapp: phone(whatsapp) })
const refundOf = ({ bank, bankName, number, owner }: Values): RefundAccount => ({ bank: bank === otherBank ? bankName : bank, number, owner })

const bankLogo = (name: string) => (hasLogo(name) ? <PayLogo name={name} /> : null)

const blankAddress: Address = { kind: "rumah", name: "", phone: "", province: "", city: "", district: "", village: "", postal: "", street: "", note: "" }

type PayGroup = "card" | "qris" | "ewallet" | "va" | "outlet"

type Group = Choice<PayGroup> & { readonly methods: ReadonlyArray<readonly [PaymentMethod, string]> }

const payGroups = (t: Translate<"checkout">): ReadonlyArray<Group> => [
  { value: "card", title: t("creditTitle"), text: <PayLogos names={["Visa", "Mastercard", "JCB"]} />, icon: <CreditCardIcon strokeWidth={2} absoluteStrokeWidth />, wide: true, methods: [["card", t("creditLabel")], ["debit", t("debitLabel")]] },
  { value: "qris", title: "QRIS", text: <>{t("qrisText")}<PayLogos names={["QRIS"]} /></>, icon: <QrCodeIcon strokeWidth={2} absoluteStrokeWidth />, methods: [["qris", "QRIS"]] },
  { value: "ewallet", title: t("ewalletTitle"), text: <PayLogos names={["GoPay", "ShopeePay", "DANA"]} />, icon: <WalletIcon strokeWidth={2} absoluteStrokeWidth />, methods: [["ewallet/gopay", "GoPay"], ["ewallet/shopeepay", "ShopeePay"], ["ewallet/dana", "DANA"]] },
  { value: "va", title: t("vaTitle"), text: <PayLogos names={["BCA", "Mandiri", "BNI", "BRI", "Permata"]} />, icon: <LandmarkIcon strokeWidth={2} absoluteStrokeWidth />, methods: [["va/bca", "BCA"], ["va/mandiri", "Mandiri"], ["va/bni", "BNI"], ["va/bri", "BRI"], ["va/permata", "Permata"]] },
  { value: "outlet", title: "Alfamart", text: t("outletText"), icon: <StoreIcon strokeWidth={2} absoluteStrokeWidth />, methods: [["outlet/alfamart", "Alfamart"]] },
]

type Way = "booth" | "courier" | "office"

const fillWord = { address: "address", name: "person", email: "person", whatsapp: "person", ready: "phone", bank: "account", bankName: "account", number: "account", owner: "account" } as const
const fillOrder = Object.keys(fillWord) as ReadonlyArray<keyof typeof fillWord>

const failure = {
  PriceChanged: "priceChanged",
  StockUnavailable: "stockUnavailable",
  InvalidDates: "invalidDates",
  VoucherInvalid: "voucherInvalid",
  GatewayUnavailable: "gatewayUnavailable",
  DeliveryUnavailable: "deliveryUnavailable",
  RefundAccountRequired: "refundAccountRequired",
  OrderRateLimited: "orderRateLimited",
} as const

const Part = ({ n, title, children }: { readonly n: number; readonly title: string; readonly children: React.ReactNode }) => (
  <section aria-labelledby={`bagian-${n}`} className="grid gap-5">
    <StepTitle n={n} id={`bagian-${n}`} title={title} />
    {children}
  </section>
)

const Detail = ({ label, children }: { readonly label: string; readonly children: React.ReactNode }) => (
  <div className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
    <span className="text-small font-semibold">{label}</span>
    {children}
  </div>
)

export function Checkout({ trip: planned }: { readonly trip: Trip }) {
  const t = useTranslations("checkout")
  const { language, rupiah, formatDate, say } = useLocal()
  const { productFor, planLabel, countUnits } = useProductWords()
  const { deliveryText } = useOrderWords()
  const problemsIn = useProblems()
  const form = useForm<Values>({
    initial: { coupons: planned.coupons, method: planned.product === "esim" ? "email" : `booth:${booths[0]?.id}`, day: null, hour: "", address: null, name: "", email: "", whatsapp: "", ready: false, payment: "qris", bank: "", bankName: "", number: "", owner: "" },
    known: knownCustomer(useCurrentAccount()),
  })
  const { values, problems, set } = form
  const { method, address } = values
  const accepted = Option.getOrUndefined(AsyncResult.value(useAtomValue(paymentMethodsAtom)))
  const takes = (m: PaymentMethod) => (accepted ? accepted.includes(m) : m !== "card")
  const groups = payGroups(t)
  const offered = groups.map((g) => ({ ...g, methods: g.methods.filter(([m]) => takes(m)) })).filter((g) => g.methods.length > 0)
  const payment = accepted && !accepted.includes(values.payment) ? (accepted[0] ?? values.payment) : values.payment
  const trip = { ...planned, coupons: values.coupons }
  const router = useRouter()
  const setTrip = useSetAtom(tripAtom)
  const setCart = useSetAtom(cartAtom)
  const { button, shown } = useBuyBar("isian")
  const create = useSetAtom(createOrderAtom, { mode: "promiseExit" })
  const today = useToday() ?? "2026-01-01"
  const booking = bookingOf(trip)
  const destination = trip.destination ? findDestination(trip.destination) : undefined
  const options = deliveryOptions(trip.product, today, trip.start ?? undefined, courierWorkingDays)
  const sent = useRef<{ readonly key: string; readonly what: string } | null>(null)

  if (!destination || !booking.plan || !booking.price || !booking.selection) {
    return (
      <div className="shell grid justify-items-start gap-5 py-28">
        <h1 className="display text-title">{t("notReady")}</h1>
        <p className="text-lead">{t("notReadyText")}</p>
        <KeyLink href={`/${tripQuery(trip)}`} tone="brand" size="lg">
          {t("complete")}
        </KeyLink>
      </div>
    )
  }
  const { plan, price: listed, selection } = booking
  const price = quoteFor(payment, listed)
  const group = offered.find((g) => g.methods.some(([m]) => m === payment)) ?? groups[0]!
  const choices = offered.map((g) => {
    if (g.value === "va") return { ...g, text: <PayLogos names={g.methods.map(([, bank]) => bank)} /> }
    if (g.value !== "card") return g
    if (!takes("card")) return { ...g, title: t("debitTitle"), text: <PayLogos names={["Visa", "Mastercard"]} /> }
    return listed.deposit > 0 ? { ...g, badge: t("creditBadge"), text: <>{t("creditDeposit", { charge: rupiah(listed.charge), deposit: rupiah(listed.deposit) })}{g.text}</> } : g
  })
  const way: Way = method === "courier" || method === "office" ? method : "booth"
  const first = trip.product === "esim" ? 1 : 2

  const dates = way !== "courier" && trip.start && trip.product !== "esim" ? pickupDates(way, trip.start) : []
  const date = dates.find((d) => d === values.day) ?? dates.at(-1)
  const hours = way === "courier" ? [] : pickupTimes(way)
  const time = hours.includes(values.hour) ? values.hour : ""
  const pickup = date ? { date, ...(time ? { time } : {}) } : {}
  const delivery: Delivery = method.startsWith("booth:")
    ? { method: "booth", boothId: method.slice(6), ...pickup }
    : method === "courier"
      ? { method: "courier", address: address ?? blankAddress }
      : method === "office"
        ? { method: "office", ...pickup }
        : { method: "email" }

  const inTime = options.includes("courier")
  const ways: ReadonlyArray<Choice<Way>> = [
    { value: "booth", title: t("airport"), text: t("boothText"), icon: <PlaneTakeoffIcon strokeWidth={2} absoluteStrokeWidth /> },
    { value: "courier", title: t("home"), icon: <TruckIcon strokeWidth={2} absoluteStrokeWidth />, text: inTime ? t("free") : t("notInTime"), disabled: !inTime },
    { value: "office", title: t("officePick"), text: say(office).hours, icon: <Building2Icon strokeWidth={2} absoluteStrokeWidth /> },
  ]

  const check = (now: Values): Problems<Values> => {
    const { bank, ...refund } = quoteFor(now.payment, listed).deposit > 0 ? problemsIn<keyof RefundAccount>(RefundAccount, refundOf(now)) : {}
    return {
      ...problemsIn<keyof Customer>(Customer, customerOf(now)),
      ...refund,
      ...(bank ? (now.bank === otherBank ? { bankName: t("needBank") } : { bank }) : {}),
      ready: trip.product === "esim" && !now.ready ? t("needCheck") : undefined,
      address: now.method === "courier" && !now.address ? t("needAddress") : undefined,
    }
  }

  const missing = check({ ...values, payment })
  const empty = fillOrder.find((key) => missing[key])

  const submit = form.onSubmit({
    check: (now) => check({ ...now, payment }),
    send: async (now) => {
      const wanted = { selection, delivery, customer: customerOf(now), paymentMethod: payment, ...(price.deposit > 0 ? { refund: refundOf(now) } : {}), expectedTotal: price.total, language }
      const what = JSON.stringify(wanted)
      if (sent.current?.what !== what) sent.current = { key: crypto.randomUUID(), what }
      const exit = await create({ payload: { idempotencyKey: sent.current.key, ...wanted }, ...forAccount })
      if (Exit.isSuccess(exit)) {
        setCart(removeFromCart(loadCart(), trip))
        router.push(`/pesanan/${exit.value.code}`)
        return "leaving"
      }
      const tag = errorOf(exit.cause)?._tag ?? ""
      const reason = tag in failure ? failure[tag as keyof typeof failure] : "generic"
      return { message: t(`failure.${reason}`) }
    },
  })

  return (
    <form ref={form.ref} onSubmit={submit} noValidate>
      <div className="shell grid grid-cols-[minmax(0,1fr)] items-start gap-10 pt-10 pb-24 max-sm:pt-7 max-sm:pb-16 lg:grid-cols-[minmax(0,1fr)_24.5rem] lg:gap-14 lg:pt-14">
        <div id="isian" className="grid grid-cols-[minmax(0,1fr)] gap-14 max-sm:gap-10">
          <Headline as="h1" script={t("headlineScript")}>
            {t("headline")}
          </Headline>
          {trip.product !== "esim" ? (
            <Part n={1} title={t("pickupPart")}>
              <ChoicePanels label={t("pickupPart")} columns={3} value={way} onValueChange={(next) => set({ method: next === "booth" ? `booth:${booths[0]?.id}` : next })} options={ways} />
              {way !== "courier" ? (
              <div className="checkout-detail">
              {way === "booth" ? (
                <Detail label={t("boothLabel")}>
                  <Chips label={t("boothLabel")} value={method} onValueChange={(next) => set({ method: next })} options={booths.map((b) => ({ value: `booth:${b.id}`, label: b.short }))} />
                </Detail>
              ) : null}
              {way === "office" ? (
                <Detail label={t("officeLabel")}>
                  <p>{t("office", { name: say(office).name, address: say(office).address, hours: say(office).hours })}</p>
                </Detail>
              ) : null}
              {date ? (
                <Detail label={t("pickupFrom")}>
                  <Chips joined={dates.length < 4} className="max-w-lg" label={t("pickupDate")} value={date} onValueChange={(next) => set({ day: next })} options={dates.map((d) => ({ value: d, label: formatDate(d, "day") }))} />
                </Detail>
              ) : null}
              {date ? (
                <Detail label={time ? t("timeAt", { time }) : t("time")}>
                  <HourPicker label={t("timeQuestion")} hours={hours} value={time} onValueChange={(next) => set({ hour: next })} />
                </Detail>
              ) : null}
              </div>
              ) : null}
              {way === "courier" ? (
                <>
                  <AddressPicker
                    value={address}
                    error={problems.address}
                    onValueChange={(next) => set({ address: next, name: values.name || next.name, whatsapp: values.whatsapp || localDigits(next.phone) })}
                    person={{ name: values.name, phone: values.whatsapp }}
                  />
                  {trip.start ? <p className="text-small text-ink-soft">{t("arriveBy", { date: formatDate(addDays(trip.start, -1), "day") })}</p> : null}
                </>
              ) : null}
            </Part>
          ) : null}
          <Part n={first} title={t("orderer")}>
            <div className="fields">
              <TextField full label={trip.product === "esim" ? t("fullName") : t("passportName")} autoComplete="name" placeholder={t("example.name")} {...form.text("name")} />
              <TextField label={t("email")} type="email" autoComplete="email" spellCheck={false} placeholder="nama@email.com" hint={trip.product === "esim" ? t("emailHintEsim") : t("emailHint")} {...form.text("email")} />
              <DigitsField
                label={t("whatsapp")}
                type="tel"
                autoComplete="tel"
                lead={<><Flag code="ID" className="w-5" /> +62</>}
                placeholder="812 3456 7890"
                enterKeyHint="done"
                hint={t("whatsappHint")}
                groups={phoneGroups}
                clean={localDigits}
                {...form.choice("whatsapp")}
              />
            </div>
            {trip.product === "esim" ? (
              <CheckField
                name="ready"
                checked={values.ready}
                onCheckedChange={(next) => set({ ready: next })}
                error={problems.ready}
                title={t("esimReady")}
                text={t.rich("esimCheck", { strong: (chunks) => <strong>{chunks}</strong> })}
              />
            ) : null}
            {trip.product === "esim" ? (
              <EsimDevices>{t("esimDevices")}</EsimDevices>
            ) : null}
          </Part>
          <Part n={first + 1} title={t("payPart")}>
            {offered.length > 0 ? (
              <ChoicePanels
                label={t("payMethod")}
                columns={2}
                value={group.value}
                onValueChange={(next) => {
                  const method = offered.find((g) => g.value === next)?.methods[0]
                  if (method) set({ payment: method[0] })
                }}
                options={choices}
              />
            ) : (
              <Alert tone="warning" title={t("payClosedTitle")}>
                {t("payClosedText")}
              </Alert>
            )}
            {offered.length > 0 && group.methods.length > 1 ? (
              <div className="checkout-detail">
              <Detail label={group.value === "va" ? t("bankLabel") : group.value === "card" ? t("kindLabel") : t("appLabel")}>
                <Chips<PaymentMethod> label={t("payChoice", { title: group.title })} value={payment} onValueChange={(next) => set({ payment: next })} options={group.methods.map(([value, label]) => ({ value, label: group.value === "va" ? <PayLogo name={label} /> : label }))} />
              </Detail>
              </div>
            ) : null}
            {payment === "card" && listed.deposit > 0 ? (
              <Alert tone="warning" title={t("limitTitle")}>{t("limitText")}</Alert>
            ) : null}
            {price.deposit > 0 ? (
              <div className="checkout-detail">
                <h3 className="control text-lead">{t("refundWhere", { amount: rupiah(price.deposit) })}</h3>
                <div className="fields">
                  <SelectField label={t("bank")} placeholder={t("pickOrType")} options={banks} mark={bankLogo} {...form.choice("bank")} />
                  {values.bank === otherBank ? <TextField label={t("bankName")} autoComplete="off" placeholder={t("example.bank")} {...form.text("bankName")} /> : null}
                  <DigitsField label={t("accountNumber")} autoComplete="off" placeholder="1234 5678 90" groups={[4, 4, 4, 4]} clean={(digits) => digits.slice(0, 18)} {...form.choice("number")} />
                  <TextField
                    full={values.bank !== otherBank}
                    label={t("accountOwner")}
                    hint={t("ownerHint", { days: rentalRules.depositRefundWorkingDays })}
                    autoComplete="off"
                    placeholder={t("example.name")}
                    enterKeyHint="done"
                    {...form.text("owner")}
                    action={
                      values.name.trim() !== "" && values.owner === "" ? (
                        <button type="button" className={textLinkClass("text-small")} onClick={() => set({ owner: values.name.trim() })}>
                          {t("sameAsOrderer")}
                        </button>
                      ) : null
                    }
                  />
                </div>
              </div>
            ) : null}
          </Part>
        </div>
        <div className="grid gap-5 lg:sticky lg:top-32">
          <Ticket
            title={productFor(trip.product, say(destination).name)}
            plan={planLabel(plan)}
            slug={destination.slug}
            start={trip.product === "esim" ? null : trip.start}
            end={trip.product === "wifi" ? trip.end : null}
            name={values.name}
            pickup={delivery.method === "courier" && !address ? t("toHome") : deliveryText(delivery)}
            pickupDate={date}
            pickupTime={time || undefined}
            units={t("units", { units: countUnits(trip.product, booking.units), people: trip.people })}
            quote={price}
            coupon={<CouponBox trip={trip} onChange={(coupons) => set({ coupons })} />}
            action={
              <Button ref={button} type="submit" tone="sun" size="lg" busy={form.sending && t("preparing")} className="w-full">
                {t("payNow")}
              </Button>
            }
          />
          {form.message ? <Alert tone="error">{form.message}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-x-6 text-small">
            <Link href={`/ke/${destination.slug}`} onClick={() => setTrip(trip)} className={textLinkClass()}>
              {t("changeChoice")}
            </Link>
          </div>
        </div>
      </div>
      <BuyBar shown={shown} title={productFor(trip.product, say(destination).name)} price={rupiah(price.total)} note={price.deposit > 0 ? t("withDeposit") : undefined}>
        {empty ? (
          <Button tone="brand" onClick={() => form.goTo(empty)}>
            {t(`fill.${fillWord[empty]}`)}
          </Button>
        ) : (
          <Button type="submit" tone="brand" busy={form.sending && t("preparingShort")}>
            {t("payShort")}
          </Button>
        )}
      </BuyBar>
    </form>
  )
}
