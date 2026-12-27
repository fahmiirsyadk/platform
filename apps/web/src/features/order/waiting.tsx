import { Headline, Skeleton } from "@rent/ui"
import { useTranslations } from "next-intl"

export const OrderWaiting = () => {
  const t = useTranslations("order.waiting")
  return (
    <div role="status" aria-label={t("opening")} className="grid gap-14 lg:grid-cols-[1fr_25rem]">
      <div className="grid content-start gap-5">
        <Skeleton className="h-11 w-3/5" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-4 h-80 w-full" />
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  )
}

export const CheckoutWaiting = () => {
  const t = useTranslations("order.waiting")
  return (
    <div className="shell grid grid-cols-[minmax(0,1fr)] items-start gap-10 pt-10 pb-24 lg:grid-cols-[minmax(0,1fr)_24.5rem] lg:gap-14 lg:pt-14">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
        <Headline as="h1" script={t("then")}>
          {t("pay")}
        </Headline>
        <div role="status" aria-label={t("preparing")} className="grid gap-5">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
      <Skeleton className="h-120 w-full max-lg:hidden" />
    </div>
  )
}
