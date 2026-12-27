import { type Order, todayInJakarta } from "@rent/domain"
import { textLinkClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"
import { Link } from "@/i18n/navigation"
import { useOrderWords } from "./copy"

const unpaid = new Set<Order["status"]>(["awaiting_payment", "expired"])

interface Row {
  readonly key: string
  readonly label: string
  readonly sub?: string
  readonly amount: number
}

export function MoneyBoard({ order }: { readonly order: Order }) {
  const t = useTranslations("order.money")
  const { rupiah, formatDate } = useLocal()
  const { depositState, refundCause, refundStateText } = useOrderWords()
  const paid = !unpaid.has(order.status)
  if (!paid && order.refunds.length === 0) return null

  const rows: Row[] = [{ key: "paid", label: t("paid"), amount: order.quote.total }]
  if (order.deposit) {
    rows.push({ key: "deposit", label: t("deposit"), ...(order.refunds.length === 0 ? { sub: depositState(order.deposit.state) } : {}), amount: order.deposit.amount })
    if (order.deposit.fee > 0) rows.push({ key: "fee", label: t("lateFee"), amount: -order.deposit.fee })
    if (order.deposit.charge > 0) rows.push({ key: "charge", label: t("damage"), amount: -order.deposit.charge })
  }
  for (const refund of order.refunds) {
    rows.push({
      key: refund.id,
      label: t("returned"),
      sub: t("sub", {
        cause: refundCause(refund.cause),
        state: refund.state === "sent" && refund.sentAt ? t("transferred", { date: formatDate(todayInJakarta(refund.sentAt), "short") }) : refundStateText(refund.state),
      }),
      amount: refund.amount,
    })
  }

  return (
    <section aria-labelledby="uangmu" className="rounded-board bg-white p-6 lift-soft md:p-8">
      <h2 id="uangmu" className="text-heading font-semibold">
        {t("title")}
      </h2>
      <dl className="mt-4">
        {rows.map((row) => (
          <div key={row.key} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 border-t border-line py-3.5 first:border-t-0">
            <dt>
              {row.label}
              {row.sub ? <span className="block text-small text-ink-soft">{row.sub}</span> : null}
            </dt>
            <dd className="tnum font-semibold">{rupiah(row.amount)}</dd>
          </div>
        ))}
      </dl>
      {order.invoice ? (
        <p className="mt-4">
          <Link href={`/pesanan/${order.code}/invoice`} className={textLinkClass()}>
            {t("invoice")}
          </Link>
        </p>
      ) : null}
    </section>
  )
}
