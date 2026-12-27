import { findDestination } from "@rent/catalog"

export interface Photo {
  readonly src: string
  readonly focus: string
  readonly cutout?: boolean | undefined
}

export const photos = {
  meja: "/kampanye/meja.webp",
  potret: "/kampanye/potret.webp",
  shibuya: "/kampanye/shibuya.webp",
  lempar: "/kampanye/lempar.webp",
  jalan: "/kampanye/jalan.webp",
  masuk: "/kampanye/masuk.webp",
} as const

export const photoOf = (slug: string): string => findDestination(slug)?.photo ?? "/photos/hero-travel.jpg"

export const hasPhoto = (slug: string): boolean => findDestination(slug)?.photo !== undefined
