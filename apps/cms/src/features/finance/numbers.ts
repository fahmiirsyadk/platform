import type { FinanceDay, FinanceSummary } from "@rent/domain"

export const netOf = (day: FinanceDay): number => day.invoiced - day.credited

export const changeFrom = (before: number, now: number): number | undefined => (before > 0 ? Math.round(((now - before) / before) * 100) : undefined)

export const totalsOf = ({ days, before }: FinanceSummary) => {
  const sales = days.reduce((sum, day) => sum + netOf(day), 0)
  const orders = days.reduce((sum, day) => sum + day.orders, 0)
  return { sales, orders, salesChange: changeFrom(before.sales, sales), ordersChange: changeFrom(before.orders, orders) }
}

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
export const shortRupiah = (value: number): string => `${value < 0 ? "-" : ""}Rp${compact.format(Math.abs(value))}`
