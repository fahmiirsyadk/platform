"use client"

import type { Account } from "@rent/domain"
import { Sheet } from "@rent/ui"
import { useTranslations } from "next-intl"
import { Profile, SignOut } from "./profile"
import { SignIn } from "./sign-in"

interface AccountSheetProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly account: Account | null
}

export default function AccountSheet({ open, onOpenChange, account }: AccountSheetProps) {
  const t = useTranslations("account.sheet")
  const close = () => onOpenChange(false)
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={account ? (account.customer ? t("account") : t("register")) : t("signIn")} {...(account?.customer ? { footer: <SignOut onDone={close} /> } : { focus: "input" })}>
      {account ? <Profile account={account} onLeave={close} onRegistered={close} /> : <SignIn onSignedIn={close} />}
    </Sheet>
  )
}
