import type { DataPlan } from "@rent/domain"
import { cn } from "@rent/ui"
import { CalendarDaysIcon, ChevronDownIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

interface DaysSelectProps {
  readonly label: string
  readonly plans: ReadonlyArray<DataPlan>
  readonly current: DataPlan
  readonly onPick: (id: string) => void
  readonly wide?: boolean
}

export const DaysSelect = ({ label, plans, current, onPick, wide = false }: DaysSelectProps) => {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const single = plans.length < 2
  return (
    <span className={cn("days", wide && "days-wide")} data-single={single || undefined}>
      <CalendarDaysIcon aria-hidden="true" className="days-icon" {...line} />
      {single ? (
        <span className="control">{t("days", { count: current.days })}</span>
      ) : (
        <>
          <span aria-hidden="true" className="control">
            {t("days", { count: current.days })}
          </span>
          <ChevronDownIcon aria-hidden="true" className="days-icon days-more" {...line} />
          <select aria-label={label} value={current.id} onChange={(event) => onPick(event.currentTarget.value)}>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {t("dayOption", { count: plan.days, amount: rupiah(plan.price) })}
              </option>
            ))}
          </select>
        </>
      )}
    </span>
  )
}
