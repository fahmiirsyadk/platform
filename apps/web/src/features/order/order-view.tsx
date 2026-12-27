"use client"

import { useAtomRefresh } from "@effect/atom-react"
import { findDestination, links } from "@rent/catalog"
import { type Order, type OrderStatus, canCancel, happyPath } from "@rent/domain"
import { Button, Empty, keyClass } from "@rent/ui"
import { Cause, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { useLocal } from "@/i18n/local"
import { useEffect } from "react"
import { forOrder, orderAtom, sandboxAdvanceAtom } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { useSandbox } from "@/lib/use-sandbox"
import { useToday } from "@/lib/use-today"
import { useOrderWords } from "./copy"
import { CancelOrder } from "./cancel-order"
import { MoneyBoard } from "./money-board"
import { Payment } from "./payment"
import { RefundAccountForm } from "./refund-account"
import { SupportBoard } from "./support"
import { Ticket } from "./ticket"
import { Tracking } from "./tracking"
import { OrderWaiting } from "./waiting"

const stuck = new Set<OrderStatus>(["return_due"])

export function OrderView({ code }: { readonly code: string }) {
  const t = useTranslations("order.view")
  const { say } = useLocal()
  const { productFor, planLabel, countUnits } = useProductWords()
  const { deliveryText } = useOrderWords()
  const result = useAtomValue(orderAtom(code))
  const refresh = useAtomRefresh(orderAtom(code))
  const today = useToday()
  const order = Option.getOrUndefined(AsyncResult.value(result))
  const waiting = order?.status === "awaiting_payment"

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(refresh, 5000)
    return () => clearInterval(timer)
  }, [waiting, refresh])

  if (!order || !today) {
    const failed = AsyncResult.isFailure(result)
    const unknownCode = failed && result.cause.reasons.some((reason) => Cause.isFailReason(reason) && reason.error._tag === "OrderNotFound")
    return (
      <div className="shell pt-16 pb-24" aria-busy={!failed || result.waiting}>
        {failed && !unknownCode ? (
          <Empty
            title={t("failTitle")}
            action={
              <div className="flex flex-wrap gap-3">
                <Button tone="brand" size="lg" onClick={refresh} busy={result.waiting && t("retrying")}>
                  {t("retry")}
                </Button>
                <a href={links.whatsapp} className={keyClass("white", "lg")}>
                  {t("consultant")}
                </a>
              </div>
            }
          >
            {t("failText", { code })}
          </Empty>
        ) : failed ? (
          <Empty
            title={t("missingTitle")}
            action={
              <KeyLink href="/pesanan" tone="brand" size="lg">
                {t("anotherCode")}
              </KeyLink>
            }
          >
            {t("missingText", { code })}
          </Empty>
        ) : (
          <OrderWaiting />
        )}
      </div>
    )
  }

  const destination = findDestination(order.selection.destination)
  const ticket = {
    title: productFor(order.plan.kind, destination ? say(destination).name : order.selection.destination),
    plan: planLabel(order.plan),
    slug: order.selection.destination,
    start: order.selection.start,
    end: order.selection.end,
    name: order.customer.name,
    pickup: deliveryText(order.delivery),
    pickupDate: "date" in order.delivery ? order.delivery.date : undefined,
    pickupTime: "time" in order.delivery ? order.delivery.time : undefined,
    units: countUnits(order.plan.kind, order.selection.quantity),
    quote: order.quote,
  }
  const paid = !waiting && order.status !== "expired" && order.status !== "cancelled"
  return (
    <div className="min-h-svh bg-fog">
      <div className="shell grid items-start gap-x-14 gap-y-12 pt-10 pb-24 lg:grid-cols-[1fr_25rem]">
        <div className="grid min-w-0 gap-6">
          {waiting ? (
            <Payment order={order} />
          ) : (
            <>
              <Tracking order={order} today={today} />
              <Demo order={order} />
              <RefundAccountForm order={order} />
              <MoneyBoard order={order} />
            </>
          )}
          <SupportBoard order={order} />
          {canCancel(order.plan.kind, order.status) ? <CancelOrder order={order} /> : null}
        </div>
        <div className="lg:sticky lg:top-32">
          <Ticket {...ticket} stamped={paid} />
        </div>
      </div>
    </div>
  )
}

function Demo({ order }: { readonly order: Order }) {
  const t = useTranslations("order.demo")
  const advance = useSetAtom(sandboxAdvanceAtom, { mode: "promiseExit" })
  const open = useSandbox()
  const path = happyPath(order.plan.kind, order.delivery.method)
  if (!open || stuck.has(order.status) || !path.slice(0, -1).includes(order.status)) return null
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button tone="white" onClick={() => advance(forOrder(order.code))}>
        {t("advance")}
      </Button>
      <p className="text-small text-ink-soft">{t("note")}</p>
    </div>
  )
}
