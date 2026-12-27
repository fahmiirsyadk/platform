"use client"

import { keyClass } from "@rent/ui"
import { UserIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { useAtom } from "@/lib/atoms"
import { useOpened } from "@/lib/use-opened"
import { accountLabel, useCurrentAccount } from "./current"
import { useOpenAccount } from "./open"
import { accountOpenAtom } from "./state"

const loadSheet = () => import("./account-sheet")
const AccountSheet = dynamic(loadSheet, { ssr: false })

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

export function AccountButton() {
  const t = useTranslations("account.button")
  const [open, setOpen] = useAtom(accountOpenAtom)
  const opened = useOpened(open)
  const account = useCurrentAccount()
  const openAccount = useOpenAccount()

  return (
    <>
      {account ? (
        <button type="button" aria-haspopup="dialog" aria-label={t("accountAria", { name: accountLabel(account) })} onPointerEnter={() => void loadSheet()} onFocus={() => void loadSheet()} onClick={openAccount} className={keyClass("white", "sm", "relative max-nav:size-11 max-nav:px-0! max-sm:size-10 max-sm:min-h-10 before:absolute before:-inset-0.5")}>
          <UserIcon aria-hidden="true" className="size-5 text-brand-ink" {...line} />
          <span className="max-w-28 truncate max-nav:hidden">{accountLabel(account)}</span>
          <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand nav:hidden" />
        </button>
      ) : (
        <Link
          href="/masuk"
          aria-label={t("signInAria")}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            openAccount()
          }}
          className={keyClass("brand", "sm", "relative max-nav:size-11 max-nav:px-0! max-sm:size-10 max-sm:min-h-10 before:absolute before:-inset-0.5")}
        >
          <UserIcon aria-hidden="true" className="size-5" {...line} />
          <span className="max-nav:hidden">{t("signIn")}</span>
        </Link>
      )}
      {opened ? <AccountSheet open={open} onOpenChange={setOpen} account={account} /> : null}
    </>
  )
}
