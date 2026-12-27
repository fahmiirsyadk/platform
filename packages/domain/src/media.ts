import { Schema } from "effect"

export const mediaRules = { maxBytes: 4_000_000, longestSide: 2000 } as const

export const mediaTypes = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" } as const
export type MediaExtension = keyof typeof mediaTypes

export const MediaFile = Schema.Struct({ id: Schema.String, src: Schema.String, size: Schema.Int, at: Schema.Number })
export type MediaFile = typeof MediaFile.Type

const startsWith = (bytes: Uint8Array, at: number, ...expected: ReadonlyArray<number>) => expected.every((byte, i) => bytes[at + i] === byte)

export function imageKind(bytes: Uint8Array): MediaExtension | undefined {
  if (startsWith(bytes, 0, 0x52, 0x49, 0x46, 0x46) && startsWith(bytes, 8, 0x57, 0x45, 0x42, 0x50)) return "webp"
  if (startsWith(bytes, 0, 0xff, 0xd8, 0xff)) return "jpg"
  return startsWith(bytes, 0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? "png" : undefined
}
