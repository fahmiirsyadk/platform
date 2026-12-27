"use client"

import type { ProductKind } from "@rent/domain"
import { cn } from "@rent/ui"
import { type CSSProperties, useEffect } from "react"

type ObjectName = "modem" | "phone" | "sim" | "suitcase"

export const ProductObject = ({ name, className }: { readonly name: ObjectName; readonly className?: string }) => (
  <span aria-hidden="true" className={cn("product-object", className)} style={{ "--still": `url(/art/${name}-diam.webp)`, "--spin": `url(/art/${name}-kecil.webp)` } as CSSProperties} />
)

const art: Record<ProductKind, ObjectName> = { wifi: "modem", esim: "phone", sim: "sim" }

export const ProductGlyph = ({ kind, className }: { readonly kind: ProductKind; readonly className?: string }) => <ProductObject name={art[kind]} {...(className ? { className } : {})} />

export function SpinOnIntent() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const load = ({ target }: Event) => {
      const control = target instanceof Element ? target.closest("a, button, [role=radio]") : null
      for (const object of control?.querySelectorAll<HTMLElement>(":is(.product-object, .place-icon):not([data-spin])") ?? []) {
        const file = object.style.getPropertyValue("--spin").match(/url\(["']?(.+?)["']?\)/)?.[1]
        if (!file) continue
        const sheet = new Image()
        sheet.src = file
        sheet.decode().then(
          () => object.setAttribute("data-spin", ""),
          () => {},
        )
      }
    }
    document.addEventListener("pointerover", load, { passive: true })
    document.addEventListener("focusin", load)
    return () => {
      document.removeEventListener("pointerover", load)
      document.removeEventListener("focusin", load)
    }
  }, [])
  return null
}
