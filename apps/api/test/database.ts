import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Database, clientLayer, databaseLayer, localUrl } from "../src/db/index.ts"

const server = process.env.DATABASE_URL ?? localUrl

export const freshDatabase = Layer.effectContext(
  TestClock.withLive(
    Effect.gen(function* () {
      const name = `tes_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`
      const admin = yield* Layer.build(clientLayer(server))
      const sql = yield* Effect.provide(Database, admin)
      yield* sql.unsafe(`create database ${name}`)
      yield* Effect.addFinalizer(() => Effect.orDie(sql.unsafe(`drop database if exists ${name} with (force)`)))
      const url = new URL(server)
      url.pathname = `/${name}`
      return yield* Layer.build(databaseLayer(url.href))
    }).pipe(Effect.orDie),
  ),
)
