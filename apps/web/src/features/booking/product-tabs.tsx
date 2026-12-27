"use client"

import type { ProductKind } from "@rent/domain"
import { BrushWave, cn } from "@rent/ui"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { CardSimIcon, QrCodeIcon, RouterIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { ProductGlyph } from "@/components/product-object"
import { productKinds, useProductWords } from "@/lib/product"

const icons = { wifi: RouterIcon, esim: QrCodeIcon, sim: CardSimIcon } as const

export const ProductIcon = ({ kind, className = "size-6" }: { readonly kind: ProductKind; readonly className?: string }) => {
  const Icon = icons[kind]
  return <Icon aria-hidden="true" className={cn("product-icon shrink-0", className)} strokeWidth={1.75} absoluteStrokeWidth />
}

interface ProductTabsProps {
  readonly value: ProductKind
  readonly onValueChange: (kind: ProductKind) => void
}

export function ProductTabs({ value, onValueChange }: ProductTabsProps) {
  const t = useTranslations("booking.products")
  const { productName } = useProductWords()
  return (
    <SegmentedControl
      aria-label={t("label")}
      value={value}
      onValueChange={(next) => {
        const kind = productKinds.find((k) => k === next)
        if (kind) onValueChange(kind)
      }}
      className="segmented product-tabs"
    >
      <SegmentedControlIndicator className="segmented-thumb" />
      {productKinds.map((kind) => (
        <SegmentedControlItem key={kind} value={kind} className="segmented-item">
          <ProductIcon kind={kind} className="size-5 max-[23rem]:hidden" />
          {productName[kind]}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

const sweep = { wifi: 0, esim: 1, sim: 2 } as const

export function ProductShelf({ value, onValueChange, solo = false }: ProductTabsProps & { readonly solo?: boolean }) {
  const t = useTranslations("booking.products")
  const { productName } = useProductWords()
  return (
    <div className={cn("shelf-wrap", solo && "shelf-solo")}>
      <RadioGroup<ProductKind>
        aria-label={t("label")}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next)
        }}
        className="shelf"
      >
        {productKinds.map((kind) => (
          <Radio key={kind} value={kind} className="shelf-item control">
            {kind === value ? <BrushWave shape={sweep[kind]} /> : null}
            <ProductGlyph kind={kind} />
            <span>{productName[kind]}</span>
          </Radio>
        ))}
      </RadioGroup>
    </div>
  )
}
