import { OrderRateLimited } from "@rent/domain"
import { Clock, Context, Effect, Layer, Ref } from "effect"

export class OrderRateLimit extends Context.Service<
  OrderRateLimit,
  { take(key: string): Effect.Effect<void, OrderRateLimited> }
>()("@rent/api/OrderRateLimit") {
  static readonly unlimited = Layer.succeed(OrderRateLimit, OrderRateLimit.of({ take: () => Effect.void }))

  static readonly layer = ({ limit, windowMs }: { readonly limit: number; readonly windowMs: number }) =>
    Layer.effect(
      OrderRateLimit,
      Effect.map(Ref.make<ReadonlyMap<string, ReadonlyArray<number>>>(new Map()), (hits) =>
        OrderRateLimit.of({
          take: Effect.fn("OrderRateLimit.take")(function* (key: string) {
            const now = yield* Clock.currentTimeMillis
            const cutoff = now - windowMs
            const allowed = yield* Ref.modify(hits, (all) => {
              const recent = (all.get(key) ?? []).filter((at) => at > cutoff)
              if (recent.length >= limit) return [false, all] as const
              const next = new Map(all.size >= 2000 ? [...all].filter(([, times]) => times.some((at) => at > cutoff)) : all)
              next.set(key, [...recent, now])
              return [true, next] as const
            })
            if (!allowed) return yield* new OrderRateLimited()
          }),
        }),
      ),
    )
}
