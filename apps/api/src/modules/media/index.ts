import { createHash } from "node:crypto"
import { type MediaExtension, type MediaFile, MediaNotFound, MediaRefused, imageKind, mediaRules, mediaTypes } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"

interface Row {
  readonly id: string
  readonly size: number
  readonly createdAt: Date
}

const fileOf = ({ id, size, createdAt }: Row): MediaFile => ({ id, src: `/api/media/${id}`, size, at: createdAt.getTime() })

export class Media extends Context.Service<
  Media,
  {
    readonly list: Effect.Effect<ReadonlyArray<MediaFile>>
    save(by: string, bytes: Uint8Array): Effect.Effect<MediaFile, MediaRefused>
    open(id: string): Effect.Effect<{ readonly bytes: Uint8Array; readonly type: string }, MediaNotFound>
  }
>()("@rent/api/modules/media/Media") {
  static readonly layer = Layer.effect(
    Media,
    Effect.gen(function* () {
      const sql = yield* Database
      return Media.of({
        list: Effect.orDie(Effect.map(sql<Row>`select id, size, created_at from media order by created_at desc, id`, (rows) => rows.map(fileOf))),

        save: Effect.fn("Media.save")(function* (by: string, bytes: Uint8Array) {
          const kind = imageKind(bytes)
          if (!kind) return yield* new MediaRefused({ reason: "type" })
          if (bytes.byteLength > mediaRules.maxBytes) return yield* new MediaRefused({ reason: "size" })
          const row = { id: `${createHash("sha256").update(bytes).digest("hex").slice(0, 24)}.${kind}`, size: bytes.byteLength, createdAt: new Date(yield* Clock.currentTimeMillis) }
          yield* Effect.orDie(sql`insert into media ${sql.insert({ ...row, bytes, createdBy: by })} on conflict do nothing`)
          return fileOf(row)
        }),

        open: Effect.fn("Media.open")(function* (id: string) {
          const [row] = yield* Effect.orDie(sql<{ readonly bytes: Uint8Array }>`select bytes from media where id = ${id}`)
          if (!row) return yield* new MediaNotFound()
          return { bytes: row.bytes, type: mediaTypes[id.split(".").pop() as MediaExtension] }
        }),
      })
    }),
  )
}
