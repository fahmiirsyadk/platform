import { assert, layer } from "@effect/vitest"
import { imageKind, mediaRules } from "@rent/domain"
import { Effect } from "effect"
import { Media } from "../src/modules/media/index.ts"
import { testServer } from "./server.ts"

const png = (size = 40) => {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return bytes
}

layer(testServer)("gambar", (it) => {
  it.effect("gambar yang diunggah bisa dibuka lagi persis sama, dan yang sama tidak disimpan dua kali", () =>
    Effect.gen(function* () {
      const media = yield* Media
      const first = yield* media.save("staf@reroute.test", png())
      assert.match(first.src, /^\/api\/media\/[0-9a-f]{24}\.png$/)
      assert.strictEqual((yield* media.save("staf@reroute.test", png())).id, first.id)
      assert.lengthOf((yield* media.list).filter(({ id }) => id === first.id), 1)
      const { bytes, type } = yield* media.open(first.id)
      assert.deepStrictEqual([...bytes], [...png()])
      assert.strictEqual(type, "image/png")
    }))

  it.effect("yang bukan gambar, yang terlalu besar, dan yang tidak ada ditolak", () =>
    Effect.gen(function* () {
      const media = yield* Media
      const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")
      assert.deepInclude(yield* Effect.flip(media.save("staf@reroute.test", svg)), { _tag: "MediaRefused", reason: "type" })
      assert.deepInclude(yield* Effect.flip(media.save("staf@reroute.test", png(mediaRules.maxBytes + 1))), { _tag: "MediaRefused", reason: "size" })
      assert.strictEqual((yield* Effect.flip(media.open("tidak-ada.png")))._tag, "MediaNotFound")
      assert.isUndefined(imageKind(new Uint8Array()))
    }))
})
