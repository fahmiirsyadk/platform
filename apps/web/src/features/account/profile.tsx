"use client"

import { findDestination } from "@rent/catalog"
import type { Account, OrderSummary } from "@rent/domain"
import { Badge, Button, Mascot, Skeleton, textLinkClass, toast } from "@rent/ui"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { ArrowRightIcon, LogOutIcon, MailIcon, MessageCircleIcon, UserIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { Link } from "@/i18n/navigation"
import { useState } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { useOrderWords } from "@/features/order/copy"
import { useLocal } from "@/i18n/local"
import { accountOrdersAtom, forAccount, signOutAtom } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { formatContact } from "./current"
import { Register } from "./register"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

function OrderRow({ order, onLeave }: { readonly order: OrderSummary; readonly onLeave: () => void }) {
  const { formatDate, rupiah, say } = useLocal()
  const { productFor, planLabel } = useProductWords()
  const { statusTitle } = useOrderWords()
  const destination = findDestination(order.destination)
  const dates = order.start ? (order.end ? `${formatDate(order.start, "short")} – ${formatDate(order.end, "short")}` : formatDate(order.start, "short")) : null
  return (
    <li>
      <Link
        href={`/pesanan/${encodeURIComponent(order.code)}`}
        onClick={onLeave}
        className="group flex items-start gap-3.5 rounded-board border border-line bg-white p-4 transition-[border-color] hover:border-brand-ink"
      >
        {destination ? <PlaceIcon slug={destination.slug} code={destination.code} className="size-11 shrink-0" /> : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="control text-small font-semibold">
              {productFor(order.plan.kind, destination ? say(destination).name : order.destination)}
            </span>
            <Badge tone={order.status === "overdue" ? "alert" : "active"}>{statusTitle(order.status)}</Badge>
          </div>
          <p className="mt-1 text-caption text-ink-soft">
            {planLabel(order.plan)}
            {dates ? ` · ${dates}` : ""}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-small">
            <span className="tnum font-semibold">{rupiah(order.total)}</span>
            <span className="inline-flex items-center gap-1 text-caption font-semibold text-brand-ink">
              {order.code}
              <ArrowRightIcon aria-hidden="true" className="size-3.5 transition-[translate] group-hover:translate-x-0.5" strokeWidth={2} absoluteStrokeWidth />
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}

function AccountOrders({ onLeave }: { readonly onLeave: () => void }) {
  const t = useTranslations("account.orders")
  const result = useAtomValue(accountOrdersAtom)
  const orders = Option.getOrUndefined(AsyncResult.value(result))

  if (!orders && !AsyncResult.isFailure(result)) {
    return (
      <div className="grid gap-3" role="status" aria-label={t("loading")}>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 rounded-board border border-line bg-fog px-5 py-7 text-center">
        <Mascot mood="sleep" size={64} className="text-brand-ink" />
        <p className="control text-body">{t("empty")}</p>
        <p className="text-small text-ink-soft">{t("emptyText")}</p>
        <KeyLink href="/destinasi" onClick={onLeave} tone="sun" size="sm" className="mt-3">
          {t("find")}
        </KeyLink>
      </div>
    )
  }

  return (
    <ul aria-label={t("list")} className="grid gap-3">
      {orders.map((order) => (
        <OrderRow key={order.code} order={order} onLeave={onLeave} />
      ))}
    </ul>
  )
}

interface ProfileProps {
  readonly account: Account
  readonly onLeave?: () => void
  readonly onRegistered?: () => void
}

export function Profile({ account, onLeave = () => {}, onRegistered = () => {} }: ProfileProps) {
  const t = useTranslations("account.profile")
  const [editing, setEditing] = useState(false)
  if (!account.customer) return <Register account={account} onDone={onRegistered} onSkip={onLeave} />
  if (editing) return <Register account={account} onDone={() => setEditing(false)} onSkip={() => setEditing(false)} />
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-3.5 rounded-board border border-line bg-fog p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white">
          <UserIcon aria-hidden="true" className="size-5" {...line} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{account.customer.name}</p>
          <p className="flex items-center gap-1.5 truncate text-small text-ink-soft">
            {account.channel === "whatsapp" ? (
              <MessageCircleIcon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} absoluteStrokeWidth />
            ) : (
              <MailIcon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} absoluteStrokeWidth />
            )}
            <span className="truncate">{formatContact(account.contact, account.channel)}</span>
          </p>
        </div>
        <button type="button" onClick={() => setEditing(true)} aria-label={t("changeAria")} className={textLinkClass("shrink-0 text-small")}>
          {t("change")}
        </button>
      </div>

      <section aria-labelledby="judul-pesanan-akun" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="judul-pesanan-akun" className="text-body font-semibold">
            {t("orders")}
          </h3>
          <Link href="/pesanan" onClick={onLeave} className={textLinkClass("text-small")}>
            {t("track")}
          </Link>
        </div>
        <AccountOrders onLeave={onLeave} />
      </section>
    </div>
  )
}

export function SignOut({ onDone }: { readonly onDone?: () => void }) {
  const t = useTranslations("account.signOut")
  const signOut = useSetAtom(signOutAtom, { mode: "promiseExit" })
  const [leaving, setLeaving] = useState(false)
  return (
    <Button
      tone="white"
      busy={leaving && t("leaving")}
      className="w-full"
      onClick={async () => {
        setLeaving(true)
        await signOut(forAccount)
        setLeaving(false)
        toast(t("done"))
        onDone?.()
      }}
    >
      <LogOutIcon aria-hidden="true" className="size-4.5" {...line} />
      {t("label")}
    </Button>
  )
}
