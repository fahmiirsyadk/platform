import { PgClient } from "@effect/sql-pg"
import { Effect, Layer, Redacted, String as Text } from "effect"
import { Migrator, SqlError, type Statement } from "effect/sql"
import { migrations } from "./migrations.ts"

export const Database = PgClient.PgClient
export type Database = PgClient.PgClient

export type Fragment = Statement.Fragment

export const inTransaction =
  (sql: Database) =>
  <A, E, R>(work: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
    Effect.catch(sql.withTransaction(work), (error) => (SqlError.isSqlError(error) ? Effect.die(error) : Effect.fail(error as E)))

export const localUrl = "postgres://reroute:reroute@127.0.0.1:54320/reroute"

export const clientLayer = (url: string) =>
  PgClient.layer({ url: Redacted.make(url), transformResultNames: Text.snakeToCamel, transformQueryNames: Text.camelToSnake, transformJson: false })

const migrate = Layer.effectDiscard(Migrator.make({})({ loader: Migrator.fromRecord(migrations), table: "migrations" }))

export const databaseLayer = (url: string) => migrate.pipe(Layer.provideMerge(clientLayer(url)), Layer.orDie)
