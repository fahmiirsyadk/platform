import { cn } from "@rent/ui"
import Image from "next/image"
import { Flag } from "./flag"

const modeled = new Set([
  "japan", "south-korea", "singapore", "malaysia", "saudi-arabia", "europe", "china", "thailand",
  "australia", "turkey", "vietnam", "hong-kong", "taiwan", "united-kingdom", "united-states", "indonesia",
])

export const hasMiniature = (slug: string): boolean => modeled.has(slug)

const middle: Readonly<Record<string, readonly [number, number]>> = {
  australia: [0.5, 0.656], china: [0.5, 0.583], europe: [0.5, 0.527], "hong-kong": [0.5, 0.589], indonesia: [0.5, 0.531], japan: [0.5, 0.634],
  malaysia: [0.5, 0.527], "saudi-arabia": [0.44, 0.618], singapore: [0.493, 0.569], "south-korea": [0.5, 0.5], taiwan: [0.5, 0.509], thailand: [0.5, 0.571],
  turkey: [0.5, 0.554], "united-kingdom": [0.5, 0.496], "united-states": [0.5, 0.6], vietnam: [0.5, 0.71],
}

interface PlaceIconProps {
  readonly slug: string
  readonly code: string
  readonly className?: string
  readonly order?: number
  readonly centered?: boolean
  readonly sharp?: string
}

export function PlaceIcon({ slug, code, className, order, centered = false, sharp }: PlaceIconProps) {
  const [x, y] = middle[slug] ?? [0.5, 0.5]
  if (!modeled.has(slug)) {
    return (
      <span className={cn("grid place-items-center", className)}>
        <Flag code={code} className="w-3/5" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      data-intro={order === undefined ? undefined : ""}
      className={cn("place-icon", className)}
      style={{ "--spin": `url(/places/${slug}.webp)`, "--order": order ?? 0, ...(centered ? { translate: `${(0.5 - x) * 100}% ${(0.5 - y) * 100}%` } : {}) } as React.CSSProperties}
    >
      {sharp ? (
        <Image src={`/places/${slug}-besar.webp`} alt="" width={880} height={880} sizes={sharp} className="size-full" />
      ) : (
        <Image src={`/places/${slug}-diam.webp`} alt="" width={224} height={224} unoptimized className="size-full" />
      )}
    </span>
  )
}
