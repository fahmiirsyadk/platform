"use client"

import { findDestination } from "@rent/catalog"
import { Mascot, Sheet, keyClass, textLinkClass } from "@rent/ui"
import { Trash2Icon } from "lucide-react"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { PlaceIcon } from "@/components/place-icon"
import { type Trip, bookingOf, tripAtom, tripQuery } from "@/features/booking/state"
import { useLocal } from "@/i18n/local"
import { Link } from "@/i18n/navigation"
import { useAtom, useSetAtom } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { useToday } from "@/lib/use-today"
import { cartAtom, cartKey, removeFromCart } from "./state"

function CartItem({ trip, past, onRemove, onLeave }: { readonly trip: Trip; readonly past: boolean; readonly onRemove: () => void; readonly onLeave: () => void }) {
  const t = useTranslations("cart")
  const { formatDate, rupiah, say } = useLocal()
  const { countUnits, planLabel, productName } = useProductWords()
  const setTrip = useSetAtom(tripAtom)
  const { plan, price, units } = bookingOf(trip)
  const destination = findDestination(trip.destination ?? "")
  if (!plan || !price || !destination) return null
  const name = t("name", { product: productName[trip.product], place: say(destination).name })
  const dates = trip.start ? (trip.end ? `${formatDate(trip.start, "short")} – ${formatDate(trip.end, "short")}` : formatDate(trip.start, "short")) : null
  return (
    <li className="cart-item">
      <PlaceIcon slug={destination.slug} code={destination.code} className="cart-place" />
      <div className="min-w-0">
        <p className="control text-lead leading-tight">{name}</p>
        <p className="mt-1 text-small">{planLabel(plan)}</p>
        <p className="tnum text-small text-ink-soft">
          {countUnits(trip.product, units)}, {t("people", { count: trip.people })}
          {dates ? `, ${dates}` : ""}
        </p>
        {past ? <p className="mt-1 text-small font-semibold text-red-text">{t("past")}</p> : null}
      </div>
      <button type="button" aria-label={t("remove", { name })} onClick={onRemove} className="cart-remove">
        <Trash2Icon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
      </button>
      <div className="cart-pay">
        <p className="tnum">
          <span className="font-head-wide text-lead">{rupiah(price.total)}</span>
          {price.deposit > 0 ? <span className="block text-caption text-ink-soft">{t("deposit", { amount: rupiah(price.deposit) })}</span> : null}
        </p>
        <div className="ml-auto flex items-center gap-4">
          <Link
            href={`/ke/${destination.slug}?produk=${trip.product}&paket=${plan.id}`}
            onClick={() => {
              setTrip(trip)
              onLeave()
            }}
            className={textLinkClass("text-small")}
          >
            {t("change")}
          </Link>
          {past ? null : (
            <KeyLink href={`/pesan${tripQuery(trip)}`} onClick={onLeave} tone="brand" size="sm">
              {t("pay")}
            </KeyLink>
          )}
        </div>
      </div>
    </li>
  )
}

export default function CartSheet({ open, onOpenChange }: { readonly open: boolean; readonly onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("cart")
  const { rupiah } = useLocal()
  const [cart, setCart] = useAtom(cartAtom)
  const today = useToday()
  const total = cart.reduce((sum, trip) => sum + (bookingOf(trip).price?.total ?? 0), 0)
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      wide
      footer={
        cart.length > 1 ? (
          <p className="flex w-full flex-wrap items-baseline justify-between gap-x-6">
            <span className="text-small">{t("oneByOne")}</span>
            <span className="tnum">
              {t.rich("all", { amount: rupiah(total), big: (chunks) => <span className="font-head-wide text-lead">{chunks}</span> })}
            </span>
          </p>
        ) : undefined
      }
    >
      {cart.length === 0 ? (
        <div className="grid justify-items-center gap-3 py-6 text-center">
          <Mascot mood="sleep" size={88} className="text-brand-ink" />
          <p className="control text-lead">{t("empty")}</p>
          <Link href="/destinasi" onClick={() => onOpenChange(false)} className={keyClass("sun", "md", "mt-2")}>
            {t("find")}
          </Link>
        </div>
      ) : (
        <ul aria-label={t("content")} className="grid gap-3">
          {cart.map((trip) => (
            <CartItem key={cartKey(trip)} trip={trip} past={trip.start !== null && today !== null && trip.start <= today} onRemove={() => setCart(removeFromCart(cart, trip))} onLeave={() => onOpenChange(false)} />
          ))}
        </ul>
      )}
    </Sheet>
  )
}
