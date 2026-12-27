"use client"

import { Wordmark } from "@rent/art/brand"
import { type CreditNote, type Invoice, todayInJakarta } from "@rent/domain"
import { Button, Empty, Skeleton, textLinkClass } from "@rent/ui"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { Link } from "@/i18n/navigation"
import { useLocal } from "@/i18n/local"
import { errorOf, invoiceAtom } from "@/lib/api"
import { useAtomValue } from "@/lib/atoms"
import { useOrderWords } from "./copy"

const printOnly = "@media print { body > *:not(main) { display: none !important } body { background: #fff } }"

export function InvoiceView({ code }: { readonly code: string }) {
  const t = useTranslations("order.invoice")
  const result = useAtomValue(invoiceAtom(code))
  const invoice = Option.getOrUndefined(AsyncResult.value(result))

  if (!invoice) {
    if (AsyncResult.isFailure(result)) {
      const tag = errorOf(result.cause)?._tag
      const missing = tag === "InvoiceNotFound" || tag === "OrderNotFound"
      return (
        <div className="shell pt-16 pb-24">
          <Empty
            title={missing ? t("missingTitle") : t("failTitle")}
            action={
              <KeyLink href={`/pesanan/${code}`} tone="brand" size="lg">
                {t("back")}
              </KeyLink>
            }
          >
            {missing ? t("missingText", { code }) : t("failText")}
          </Empty>
        </div>
      )
    }
    return (
      <div className="shell pt-16 pb-24" role="status" aria-label={t("opening")}>
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  return (
    <div className="shell pt-10 pb-24 print:p-[16mm]">
      <style>{printOnly}</style>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href={`/pesanan/${invoice.orderCode}`} className={textLinkClass()}>
          {t("back")}
        </Link>
        <Button tone="brand" onClick={() => window.print()}>
          {t("print")}
        </Button>
      </div>
      <InvoiceSheet invoice={invoice} />
    </div>
  )
}

function InvoiceSheet({ invoice }: { readonly invoice: Invoice }) {
  const t = useTranslations("order.invoice")
  const { rupiah, formatDate } = useLocal()
  const { paymentName } = useOrderWords()
  return (
    <article className="mx-auto grid max-w-[46rem] gap-8 rounded-board bg-white p-8 text-ink md:p-12 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <Wordmark className="h-auto w-44 text-brand" />
          <p className="mt-3 text-heading font-semibold">{t("title")}</p>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-small">
          <dt className="text-ink-soft">{t("number")}</dt>
          <dd className="tnum font-semibold">{invoice.number}</dd>
          <dt className="text-ink-soft">{t("issued")}</dt>
          <dd className="tnum">{formatDate(todayInJakarta(invoice.issuedAt))}</dd>
          <dt className="text-ink-soft">{t("orderCode")}</dt>
          <dd className="tnum">{invoice.orderCode}</dd>
        </dl>
      </header>

      <section className="grid gap-1 text-small" aria-label={t("customer")}>
        <p className="font-semibold">{invoice.customer.name}</p>
        <p className="text-ink-soft">{invoice.customer.email}</p>
      </section>

      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-line text-left text-ink-soft">
            <th scope="col" className="py-2 font-normal">
              {t("description")}
            </th>
            <th scope="col" className="py-2 text-right font-normal">
              {t("amount")}
            </th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, i) => (
            <tr key={`${line.code}-${i}`} className="border-b border-line">
              <td className="py-3">{line.text}</td>
              <td className="tnum py-3 text-right">{rupiah(line.amount)}</td>
            </tr>
          ))}
          <tr className="border-b border-line">
            <td className="py-3 font-semibold">{t("sales")}</td>
            <td className="tnum py-3 text-right font-semibold">{rupiah(invoice.charge)}</td>
          </tr>
          {invoice.deposit > 0 ? (
            <tr className="border-b border-line">
              <td className="py-3 text-ink-soft">{t("depositHeld")}</td>
              <td className="tnum py-3 text-right">{rupiah(invoice.deposit)}</td>
            </tr>
          ) : null}
          <tr>
            <td className="py-3 font-semibold">{t("total")}</td>
            <td className="tnum py-3 text-right font-semibold">{rupiah(invoice.total)}</td>
          </tr>
        </tbody>
      </table>

      <p className="text-small">{t("payment", { method: paymentName(invoice.paymentMethod) })}</p>

      {invoice.credits.length > 0 ? <Credits credits={invoice.credits} /> : null}
    </article>
  )
}

function Credits({ credits }: { readonly credits: ReadonlyArray<CreditNote> }) {
  const t = useTranslations("order.invoice")
  const { rupiah, formatDate } = useLocal()
  const { refundCause } = useOrderWords()
  return (
    <section aria-labelledby="nota-kredit" className="grid gap-3 border-t border-line pt-6 text-small">
      <h2 id="nota-kredit" className="font-semibold">
        {t("credits")}
      </h2>
      {credits.map((credit) => (
        <div key={credit.number} className="grid grid-cols-[1fr_auto] gap-x-6">
          <p>
            {t.rich("credit", {
              num: (chunks) => <span className="tnum">{chunks}</span>,
              number: credit.number,
              cause: refundCause(credit.cause).toLowerCase(),
              date: formatDate(todayInJakarta(credit.issuedAt)),
            })}
          </p>
          <p className="tnum">{rupiah(-credit.amount)}</p>
        </div>
      ))}
    </section>
  )
}
