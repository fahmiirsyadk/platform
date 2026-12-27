import { couponProblem, findPlan, vouchersFor } from "@rent/catalog"
import {
  InvalidDates,
  type Plan,
  PlanNotFound,
  type Quote,
  type Selection,
  VoucherInvalid,
  dateProblem,
  priceOf,
  todayInJakarta,
} from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { CatalogStore } from "../catalog/index.ts"

interface PricedSelection {
  readonly plan: Plan
  readonly quote: Quote
}

export class Pricing extends Context.Service<
  Pricing,
  {
    price(
      selection: Selection,
    ): Effect.Effect<PricedSelection, PlanNotFound | InvalidDates | VoucherInvalid>
  }
>()("@rent/api/modules/pricing/Pricing") {
  static readonly layerNoDeps = Layer.effect(
    Pricing,
    Effect.map(CatalogStore, (catalog) => Pricing.of({
      price: Effect.fn("Pricing.price")(function* (selection: Selection) {
        const { destination, planId, quantity, start, end } = selection
        yield* catalog.current
        const plan = findPlan(destination, planId)
        if (!plan) return yield* new PlanNotFound({ destination, planId })

        const today = todayInJakarta(yield* Clock.currentTimeMillis)
        const reason = dateProblem(plan.kind, today, start, end)
        if (reason) return yield* new InvalidDates({ reason })

        const codes = selection.vouchers ?? []
        const wrong = codes.find((code, i) => couponProblem(code, codes.slice(0, i), plan.kind))
        if (wrong !== undefined) return yield* new VoucherInvalid({ code: wrong })
        return { plan, quote: priceOf({ plan, quantity, start, end, deliveryFee: 0, vouchers: vouchersFor(codes, plan.kind) }) }
      }),
    })),
  )
}
