import { publishCatalog } from "@rent/catalog"
import { type Catalog, type CatalogEntry, CatalogInvalid, CatalogItem, catalogId, catalogProblem, onSale, todayInJakarta } from "@rent/domain"
import { Clock, Context, Effect, Layer, Schema } from "effect"
import { Database, inTransaction } from "../../db/index.ts"

interface Row {
  readonly kind: CatalogItem["kind"]
  readonly id: string
  readonly active: boolean
  readonly position: number
  readonly body: unknown
}

const decode = Schema.decodeUnknownSync(CatalogItem)

const entryOf = ({ kind, active, position, body }: Row): CatalogEntry => ({ item: decode({ kind, body }), active, position })

export class CatalogStore extends Context.Service<
  CatalogStore,
  {
    readonly current: Effect.Effect<Catalog>
    readonly entries: Effect.Effect<{ readonly version: number; readonly entries: ReadonlyArray<CatalogEntry> }>
    save(by: string, entry: CatalogEntry, isNew: boolean): Effect.Effect<Catalog, CatalogInvalid>
  }
>()("@rent/api/modules/catalog/CatalogStore") {
  static readonly layer = Layer.effect(
    CatalogStore,
    Effect.gen(function* () {
      const sql = yield* Database
      const state = Effect.map(sql<{ readonly version: number; readonly day: string | null }>`select version, day from catalog_version`, ([row]) => row ?? { version: 0, day: null })
      const version = Effect.map(state, (now) => now.version)
      const today = Effect.map(Clock.currentTimeMillis, todayInJakarta)
      const rows = Effect.map(sql<Row>`select kind, id, active, position, body from catalog_items order by kind, position, id`, (all) => all.map(entryOf))

      let published: Catalog | undefined
      const publish = (next: Catalog) => {
        published = next
        publishCatalog(next)
        return next
      }

      const current = Effect.gen(function* () {
        const day = yield* today
        const now = yield* state
        if (now.day !== day) yield* sql`update catalog_version set version = version + 1, day = ${day} where day is distinct from ${day}`
        const latest = now.day === day ? now.version : yield* version
        if (published?.version === latest) return published
        return publish({ version: latest, data: onSale(yield* rows, day) })
      }).pipe(Effect.orDie)

      yield* current

      return CatalogStore.of({
        current,
        entries: Effect.orDie(Effect.all({ version, entries: rows })),

        save: Effect.fn("CatalogStore.save")(function* (by: string, { item, active, position }: CatalogEntry, isNew: boolean) {
          const id = catalogId(item)
          const saved = yield* inTransaction(sql)(
            Effect.gen(function* () {
              const [bumped] = yield* Effect.orDie(sql<{ readonly version: number }>`update catalog_version set version = version + 1 returning version`)
              const row = { kind: item.kind, id, active, position, body: sql.json(item.body), updatedAt: new Date(yield* Clock.currentTimeMillis), updatedBy: by }
              const written = yield* Effect.orDie(
                isNew
                  ? sql`insert into catalog_items ${sql.insert(row)} on conflict do nothing returning id`
                  : sql`update catalog_items set ${sql.update(row, ["kind", "id"])} where kind = ${item.kind} and id = ${id} returning id`,
              )
              if (written.length === 0) return yield* new CatalogInvalid({ reason: isNew ? `${id} sudah ada` : `${id} tidak ditemukan` })
              const all = yield* Effect.orDie(rows)
              const reason = catalogProblem(all)
              if (reason) return yield* new CatalogInvalid({ reason })
              return { version: bumped?.version ?? 0, data: onSale(all, yield* today) }
            }),
          )
          return publish(saved)
        }),
      })
    }),
  )
}
