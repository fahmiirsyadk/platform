import { type IsoDate, StockUnavailable, type Unit, UnitNotHome, type UnitState, type WifiTier, addDays, rentalRules } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"

interface Period {
  readonly from: IsoDate
  readonly to: IsoDate
}

interface Stranded {
  readonly orderCode: string
  readonly from: IsoDate
}

export class Inventory extends Context.Service<
  Inventory,
  {
    free(tier: WifiTier, period: Period): Effect.Effect<number>
    hold(orderCode: string, tier: WifiTier, quantity: number, period: Period): Effect.Effect<void, StockUnavailable>
    release(orderCode: string): Effect.Effect<void>
    handOut(orderCode: string): Effect.Effect<void, UnitNotHome>
    takeBack(orderCode: string, state: Exclude<UnitState, "out">): Effect.Effect<void>
    nightly(today: IsoDate): Effect.Effect<ReadonlyArray<Stranded>>
    readonly units: Effect.Effect<ReadonlyArray<Unit>>
    add(id: string, tier: WifiTier): Effect.Effect<Unit>
    setState(id: string, state: Exclude<UnitState, "out">): Effect.Effect<Unit, UnitNotHome>
  }
>()("@rent/api/modules/inventory/Inventory") {
  static readonly layer = Layer.effect(
    Inventory,
    Effect.gen(function* () {
      const sql = yield* Database
      const now = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms))

      const range = ({ from, to }: Period) => sql`daterange(${from}::date, ${to}::date, '[]')`

      const freeUnits = (tier: string, period: Period) => sql<{ readonly id: string; readonly state: UnitState }>`
        select id, state from units u
        where tier = ${tier} and state in ('home', 'out')
          and not exists (select 1 from reservations r where r.unit_id = u.id and r.released_at is null and r.period && ${range(period)})
        order by state = 'home' desc, id`

      const queue = (tier: string) => sql`select pg_advisory_xact_lock(hashtext(${`stok:${tier}`}))`

      const units = sql<Unit>`
        select u.id, u.tier, u.state, (
          select r.order_code from reservations r where r.unit_id = u.id and r.released_at is null
          order by r.handed_at is null, lower(r.period) limit 1
        ) as order_code
        from units u order by array_position(array['savvy', 'plus', 'ultra'], u.tier), u.id`

      const unit = (id: string) => Effect.map(units, (all) => all.find((u) => u.id === id))

      return Inventory.of({
        free: Effect.fn("Inventory.free")((tier: WifiTier, period: Period) => Effect.orDie(Effect.map(freeUnits(tier, period), (rows) => rows.length))),

        hold: Effect.fn("Inventory.hold")(function* (orderCode: string, tier: WifiTier, quantity: number, period: Period) {
          yield* Effect.orDie(queue(tier))
          const found = yield* Effect.orDie(freeUnits(tier, period))
          if (found.length < quantity) return yield* new StockUnavailable({ available: found.length })
          for (const { id } of found.slice(0, quantity)) {
            yield* Effect.orDie(sql`insert into reservations (order_code, unit_id, period) values (${orderCode}, ${id}, ${range(period)})`)
          }
        }),

        release: Effect.fn("Inventory.release")((orderCode: string) =>
          Effect.orDie(Effect.flatMap(now, (at) => sql`update reservations set released_at = ${at} where order_code = ${orderCode} and released_at is null`)),
        ),

        handOut: Effect.fn("Inventory.handOut")(function* (orderCode: string) {
          const mine = yield* Effect.orDie(sql<{ readonly id: bigint; readonly unitId: string; readonly tier: WifiTier; readonly state: UnitState; readonly from: IsoDate; readonly to: IsoDate }>`
            select r.id, r.unit_id, u.tier, u.state, lower(r.period) as from, upper(r.period) - 1 as to
            from reservations r join units u on u.id = r.unit_id
            where r.order_code = ${orderCode} and r.released_at is null and r.handed_at is null order by r.id`)
          for (const held of mine) {
            yield* Effect.orDie(queue(held.tier))
            let unitId = held.unitId
            if (held.state !== "home") {
              const spare = (yield* Effect.orDie(freeUnits(held.tier, held))).find((u) => u.state === "home")
              if (!spare) return yield* new UnitNotHome()
              unitId = spare.id
            }
            yield* Effect.orDie(sql`update reservations set unit_id = ${unitId}, handed_at = ${yield* now} where id = ${held.id}`)
            yield* Effect.orDie(sql`update units set state = 'out' where id = ${unitId}`)
          }
        }),

        takeBack: Effect.fn("Inventory.takeBack")(function* (orderCode: string, state: Exclude<UnitState, "out">) {
          const at = yield* now
          yield* Effect.orDie(sql`
            with back as (
              update reservations set released_at = ${at} where order_code = ${orderCode} and released_at is null and handed_at is not null returning unit_id
            )
            update units set state = ${state} where id in (select unit_id from back)`)
        }),

        nightly: Effect.fn("Inventory.nightly")(function* (today: IsoDate) {
          const until = addDays(today, rentalRules.turnaroundDays)
          const stranded: Array<Stranded> = []
          for (const tier of ["savvy", "plus", "ultra"] as const) {
            yield* Effect.orDie(queue(tier))
            const waiting = yield* Effect.orDie(sql<{ readonly id: bigint; readonly orderCode: string; readonly from: IsoDate; readonly to: IsoDate }>`
              select r.id, r.order_code, lower(r.period) as from, upper(r.period) - 1 as to
              from reservations r join units u on u.id = r.unit_id
              where u.tier = ${tier} and r.released_at is null and r.handed_at is null and u.state <> 'home' and lower(r.period) <= ${until}::date
              order by lower(r.period), r.id`)
            for (const { id, orderCode, from, to } of waiting) {
              const spare = (yield* Effect.orDie(freeUnits(tier, { from, to })))[0]
              if (spare?.state === "home") yield* Effect.orDie(sql`update reservations set unit_id = ${spare.id} where id = ${id}`)
              else stranded.push({ orderCode, from })
            }
          }
          yield* Effect.orDie(sql`
            update reservations late
            set period = daterange(lower(late.period), least(${addDays(until, 1)}::date, (
              select min(lower(next.period)) from reservations next
              where next.unit_id = late.unit_id and next.released_at is null and next.id <> late.id and lower(next.period) >= upper(late.period)
            )))
            where late.released_at is null and late.handed_at is not null and upper(late.period) <= ${until}::date`)
          return stranded
        }),

        units: Effect.orDie(units),

        add: Effect.fn("Inventory.add")(function* (rawId: string, tier: WifiTier) {
          const id = rawId.trim()
          yield* Effect.orDie(sql`insert into units (id, tier) values (${id}, ${tier}) on conflict (id) do nothing`)
          return (yield* Effect.orDie(unit(id))) ?? { id, tier, state: "home" as const, orderCode: null }
        }),

        setState: Effect.fn("Inventory.setState")(function* (id: string, state: Exclude<UnitState, "out">) {
          const changed = yield* Effect.orDie(sql`update units set state = ${state} where id = ${id} and state <> 'out' returning id`)
          const now = changed.length > 0 ? yield* Effect.orDie(unit(id)) : undefined
          return now ?? (yield* new UnitNotHome())
        }),
      })
    }),
  )
}
