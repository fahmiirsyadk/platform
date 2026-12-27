import { booths, office } from "@rent/catalog"
import { type Delivery, type Deposit, type IsoDate, type Order, type OrderStatus, type PaymentMethod, type Refund, type RefundCause, type SupportTopic, lateFee, rentalRules } from "@rent/domain"
import { useTranslations } from "next-intl"
import { type Translate, perLanguage, useLocal } from "@/i18n/local"

const vaBanks = { "va/bca": "BCA", "va/bni": "BNI", "va/bri": "BRI", "va/mandiri": "Mandiri", "va/permata": "Permata" } as const

const brands = { "ewallet/gopay": "GoPay", "ewallet/shopeepay": "ShopeePay", "ewallet/dana": "DANA", "outlet/alfamart": "Alfamart" } as const

export const orderWords = perLanguage((t: Translate<"words.order">, { rupiah, formatDate, say, language }) => {
  const refundText = ({ refunds, refund: account }: Order): string | undefined => {
    const waiting = refunds.filter((refund) => refund.state !== "sent")
    const total = rupiah((waiting.length > 0 ? waiting : refunds).reduce((sum, refund) => sum + refund.amount, 0))
    if (refunds.length === 0) return undefined
    if (waiting.length === 0) return t("refund.sent", { total })
    if (!account) return t("refund.account", { total })
    return t("refund.sending", { total, bank: account.bank, last: account.number.slice(-4), days: rentalRules.depositRefundWorkingDays })
  }

  const pickupText = ({ delivery }: Order): string => {
    if (!("date" in delivery) || !delivery.date) return t("text.pickup")
    const date = formatDate(delivery.date, "day")
    return delivery.time ? t("text.pickupAt", { date, time: language === "en" ? delivery.time : delivery.time.replace(":", ".") }) : t("text.pickupFrom", { date })
  }

  return {
    paymentName: (method: PaymentMethod): string => {
      if (method in vaBanks) return t("payment.va", { bank: vaBanks[method as keyof typeof vaBanks] })
      if (method in brands) return brands[method as keyof typeof brands]
      return t(`payment.${method as "qris" | "card" | "debit"}`)
    },

    deliveryText: (delivery: Delivery): string => {
      switch (delivery.method) {
        case "booth": {
          const booth = booths.find((b) => b.id === delivery.boothId)
          return booth ? say(booth).name : t("delivery.booth")
        }
        case "office":
          return say(office).name
        case "courier":
          return t("delivery.courier", { district: delivery.address.district, city: delivery.address.city })
        case "email":
          return t("delivery.email")
      }
    },

    statusTitle: (status: OrderStatus): string => t(`status.${status}`),
    depositState: (state: Deposit["state"]): string => t(`deposit.${state}`),
    refundCause: (cause: RefundCause): string => t(`cause.${cause}`),
    refundStateText: (state: Refund["state"]): string => t(`refundState.${state}`),
    topicName: (topic: SupportTopic): string => t(`topic.${topic}`),

    statusText: (order: Order, today: IsoDate): string => {
      const { status, plan, delivery, quote, selection } = order
      switch (status) {
        case "awaiting_payment":
        case "with_customer":
        case "active":
        case "return_due":
        case "issue_failed":
        case "received":
        case "issued":
        case "damaged_or_lost":
          return t(`text.${status}`)
        case "paid":
          return t(`text.paid.${plan.kind}`)
        case "preparing":
          return t(plan.kind === "sim" ? "text.preparing.sim" : "text.preparing.wifi")
        case "ready_for_pickup":
          return pickupText(order)
        case "shipped":
          return delivery.method === "courier" ? t("text.shippedTo", { district: delivery.address.district, city: delivery.address.city }) : t("text.shipped")
        case "overdue":
          return t("text.overdue", { fee: rupiah(selection.end ? lateFee(selection.end, today) : 0), daily: rupiah(rentalRules.lateFeePerDay) })
        case "return_in_transit":
          return t(quote.deposit > 0 ? "text.return_in_transit_deposit" : "text.return_in_transit")
        case "closed":
          return refundText(order) ?? t(order.deposit?.state === "forfeited" ? "text.forfeited" : "text.closed")
        case "expired":
        case "cancelled":
          return refundText(order) ?? t(`text.${status}`)
      }
    },
  }
})

export const useOrderWords = () => orderWords(useTranslations("words.order"), useLocal())
