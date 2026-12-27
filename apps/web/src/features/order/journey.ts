import { booths, findDestination } from "@rent/catalog"
import { type IsoDate, type Order, type OrderStatus, daysBetween, returnDeadline, todayInJakarta } from "@rent/domain"
import { useTranslations } from "next-intl"
import { type Translate, perLanguage, useLocal } from "@/i18n/local"
import { orderWords } from "./copy"

export type StopKey = "warehouse" | "mailbox" | "customer" | "trip" | "return"

export interface Stop {
  readonly key: StopKey
  readonly name: string
  readonly note?: string | undefined
  readonly late?: boolean
}

export interface Journey {
  readonly stops: ReadonlyArray<Stop>
  readonly at: number
}

export interface OrderHeadline {
  readonly title: string
  readonly script?: string | undefined
}

function position({ plan, delivery, status, selection }: Order, today: IsoDate): number | undefined {
  switch (status) {
    case "awaiting_payment":
    case "expired":
    case "cancelled":
      return undefined
    case "paid":
      return plan.kind === "esim" ? 0.5 : 0
    case "issue_failed":
      return 0.5
    case "preparing":
      return 0.3
    case "shipped":
      return 0.65
    case "ready_for_pickup":
    case "issued":
      return 1
    case "with_customer":
      return delivery.method === "courier" ? 1 : 1.4
    case "active":
      return 2
    case "return_due":
    case "overdue":
      return 2.35
    case "return_in_transit":
      return 2.7
    case "received":
    case "damaged_or_lost":
      return 3
    case "closed":
      return plan.kind === "wifi" ? 3 : plan.kind === "sim" && selection.start && today < selection.start ? 1 : 2
  }
}

export const journeyWords = perLanguage((t: Translate<"words.journey">, { formatDate, say }) => {
  const short = (date: IsoDate) => formatDate(date, "short")

  const span = (start: IsoDate, end: IsoDate) => (start.slice(0, 7) === end.slice(0, 7) ? `${Number(start.slice(8))}–${short(end)}` : `${short(start)} – ${short(end)}`)

  const placeOf = (order: Order): string => {
    const destination = findDestination(order.selection.destination)
    return destination ? say(destination).name : t("place")
  }

  const dayOf = ({ events }: Order, status: OrderStatus): string | undefined => {
    const event = events.findLast((one) => one.status === status)
    return event ? short(todayInJakarta(event.at)) : undefined
  }

  const dated = (key: "sent" | "got" | "before" | "pickup" | "arrived" | "prepared" | "paidOn", day: string | undefined) => (day ? t(key, { day }) : undefined)

  const until = (today: IsoDate, date: IsoDate | undefined): string | undefined => {
    if (!date) return undefined
    const days = daysBetween(today, date)
    if (days < 0) return undefined
    return days === 0 ? t("when.today") : days === 1 ? t("when.tomorrow") : t("when.later", { days })
  }

  const lateBy = (end: IsoDate, today: IsoDate) => Math.max(daysBetween(returnDeadline(end), today), 1)

  const receiving = (order: Order): Stop => {
    const { delivery, selection } = order
    if (delivery.method === "email") return { key: "mailbox", name: t("mailbox"), note: dated("sent", dayOf(order, "issued")) ?? t(order.status === "issue_failed" ? "working" : "soon"), late: order.status === "issue_failed" }
    const got = dated("got", dayOf(order, "with_customer") ?? (order.plan.kind === "sim" ? dayOf(order, "closed") : undefined))
    if (delivery.method === "courier") return { key: "customer", name: t(`home.${delivery.address.kind}`), note: got ?? dated("before", selection.start && short(selection.start)) }
    const booth = delivery.method === "booth" ? booths.find(({ id }) => id === delivery.boothId)?.short : undefined
    return { key: "customer", name: booth ?? t(delivery.method === "office" ? "office" : "booth"), note: got ?? dated("pickup", delivery.date && short(delivery.date)) }
  }

  const returning = (order: Order, today: IsoDate, end: IsoDate): Stop => {
    if (order.status === "overdue") return { key: "return", name: t("back"), note: t("late", { days: lateBy(end, today) }), late: true }
    return { key: "return", name: t("back"), note: dated("arrived", dayOf(order, "received")) ?? t("deadline", { day: short(returnDeadline(end)) }) }
  }

  const journeyOf = (order: Order, today: IsoDate): Journey | undefined => {
    const at = position(order, today)
    if (at === undefined) return undefined
    const { start, end } = order.selection
    const prepared = dated("prepared", dayOf(order, "preparing")) ?? dated("paidOn", dayOf(order, "paid"))
    return {
      at,
      stops: [
        { key: "warehouse", name: order.plan.kind === "esim" ? "Reroute" : t("warehouse"), note: prepared },
        receiving(order),
        { key: "trip", name: placeOf(order), note: start && end ? span(start, end) : start ? t("departs", { day: short(start) }) : t("onLanding") },
        ...(order.plan.kind === "wifi" && end ? [returning(order, today, end)] : []),
      ],
    }
  }

  const headlineOf = (order: Order, today: IsoDate, statusTitle: (status: OrderStatus) => string): OrderHeadline => {
    const { plan, selection, status } = order
    const mine = t(`mine.${plan.kind}`)
    const leaving = until(today, selection.start)
    const script = leaving && t("leaving", { when: leaving })
    switch (status) {
      case "paid":
        return { title: t("title.paid"), script: plan.kind === "esim" ? t("script.paid") : script }
      case "preparing":
      case "shipped":
      case "ready_for_pickup":
      case "with_customer":
        return { title: t(`title.${status}`, { mine }), script }
      case "active": {
        const back = until(today, selection.end)
        return { title: t("title.active", { place: placeOf(order) }), script: back && t("returning", { when: back }) }
      }
      case "return_due": {
        const left = selection.end ? daysBetween(today, returnDeadline(selection.end)) : -1
        return { title: t("title.return_due"), script: left < 0 ? undefined : left === 0 ? t("script.lastDay") : t("script.left", { days: left }) }
      }
      case "overdue":
        return { title: t("title.overdue"), script: selection.end && t("script.late", { days: lateBy(selection.end, today) }) }
      case "return_in_transit":
      case "issued":
        return { title: t(`title.${status}`, { mine }), script: t(`script.${status}`) }
      case "received":
      case "closed":
        return { title: t(`title.${status}`), script: t(`script.${status}`) }
      case "damaged_or_lost":
      case "issue_failed":
        return { title: t(`title.${status}`) }
      default:
        return { title: statusTitle(status) }
    }
  }

  return { journeyOf, headlineOf }
})

export function useJourneyWords() {
  const local = useLocal()
  const { statusTitle } = orderWords(useTranslations("words.order"), local)
  const { journeyOf, headlineOf } = journeyWords(useTranslations("words.journey"), local)
  return { journeyOf, headlineOf: (order: Order, today: IsoDate) => headlineOf(order, today, statusTitle) }
}
