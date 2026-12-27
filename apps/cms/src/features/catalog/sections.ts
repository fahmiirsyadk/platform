import type { CatalogKind } from "@rent/domain"

export type CatalogSectionId = "paket" | "produk" | "destinasi" | "promo" | "beranda" | "info"

export interface CatalogSection {
  readonly id: CatalogSectionId
  readonly title: string
  readonly href: string
  readonly kinds: ReadonlyArray<CatalogKind>
}

export const catalogSections: ReadonlyArray<CatalogSection> = [
  { id: "paket", title: "Paket", href: "/katalog/paket", kinds: ["plan"] },
  { id: "produk", title: "Produk", href: "/katalog/produk", kinds: ["product"] },
  { id: "destinasi", title: "Destinasi", href: "/katalog/destinasi", kinds: ["destination", "region", "area"] },
  { id: "promo", title: "Acara & Kupon", href: "/katalog/promo", kinds: ["campaign", "coupon"] },
  { id: "beranda", title: "Beranda & FAQ", href: "/katalog/beranda", kinds: ["banner", "question"] },
  { id: "info", title: "Booth & Platform", href: "/katalog/info", kinds: ["booth", "shop"] },
]

export const findCatalogSection = (id: string): CatalogSection | undefined => catalogSections.find((section) => section.id === id)

export const sectionForKind = (kind: string | null | undefined): CatalogSection =>
  catalogSections.find((section) => kind !== null && kind !== undefined && section.kinds.includes(kind as CatalogKind)) ?? catalogSections[0]!
