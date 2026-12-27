"use client"

import { Button, keyClass, toast } from "@rent/ui"
import { ShoppingBagIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import dynamic from "next/dynamic"
import { useEffect } from "react"
import { type Trip, bookingOf, tripQuery } from "@/features/booking/state"
import { useAtom, useSetAtom } from "@/lib/atoms"
import { useIdle } from "@/lib/use-idle"
import { useOpened } from "@/lib/use-opened"
import { addToCart, cartAtom, cartKey, cartOpenAtom, isStore, loadCart } from "./state"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

const loadSheet = () => import("./cart-sheet")
const CartSheet = dynamic(loadSheet, { ssr: false })

export function CartButton() {
  const t = useTranslations("cart")
  const [cart, setCart] = useAtom(cartAtom)
  const [open, setOpen] = useAtom(cartOpenAtom)
  const opened = useOpened(open)
  const idle = useIdle()

  useEffect(() => {
    setCart(loadCart())
    const sync = (event: StorageEvent) => {
      if (isStore(event.key)) setCart(loadCart())
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [setCart])

  useEffect(() => {
    if (idle) void loadSheet()
  }, [idle])

  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={cart.length > 0 ? t("titleCount", { count: cart.length }) : t("title")} onClick={() => setOpen(true)} className={keyClass("white", "sm", "relative size-11 px-0! max-sm:size-10 max-sm:min-h-10 before:absolute before:-inset-0.5")}>
        <ShoppingBagIcon aria-hidden="true" className="size-5" {...line} />
        {cart.length > 0 ? (
          <span key={cart.length} aria-hidden="true" className="cart-count control tnum">
            {cart.length}
          </span>
        ) : null}
      </button>
      {opened ? <CartSheet open={open} onOpenChange={setOpen} /> : null}
    </>
  )
}

export function AddToCart({ trip, onMissing }: { readonly trip: Trip; readonly onMissing: () => void }) {
  const t = useTranslations("cart")
  const [cart, setCart] = useAtom(cartAtom)
  const setOpen = useSetAtom(cartOpenAtom)
  const inside = cart.find((other) => cartKey(other) === cartKey(trip))
  const same = inside !== undefined && tripQuery(inside) === tripQuery(trip)
  return (
    <Button
      tone="ghost"
      size="md"
      className="w-full"
      onClick={() => {
        if (same) {
          setOpen(true)
          return
        }
        if (!bookingOf(trip).selection) {
          onMissing()
          return
        }
        setCart(addToCart(cart, trip))
        toast(t(inside ? "updated" : "added"))
      }}
    >
      <ShoppingBagIcon aria-hidden="true" className="size-5" {...line} />
      {t(same ? "open" : inside ? "update" : "add")}
    </Button>
  )
}
