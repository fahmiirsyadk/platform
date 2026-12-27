"use client"

import { Headline, Skeleton } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useRouter } from "@/i18n/navigation"
import { useState } from "react"
import { type Guide, GuideBoard } from "@/components/guide-board"
import { accountLabel, useAccountStatus } from "./current"
import { Profile, SignOut } from "./profile"
import { SignIn } from "./sign-in"

const idle: Guide = { mood: "idle", length: 0 }

export function SignInSide({ next }: { readonly next: string | null }) {
  const t = useTranslations("account.side")
  const account = useAccountStatus()
  const router = useRouter()
  const [guide, setGuide] = useState(idle)
  return (
    <div className="entry-side">
      {account && !account.customer ? (
        <Headline as="h1" script={t("registerScript")}>
          {t("register")}
        </Headline>
      ) : account ? (
        <Headline as="h1" script={t("helloScript")}>
          {t("hello", { name: accountLabel(account) })}
        </Headline>
      ) : (
        <Headline as="h1" script={t("titleScript")}>
          {t("title")}
        </Headline>
      )}
      <GuideBoard guide={account ? idle : guide} mail={guide.mood === "picked" && !account}>
        {account ? (
          <div className="grid gap-6">
            <Profile account={account} onLeave={() => (account.customer ? undefined : router.push(next ?? "/"))} onRegistered={() => (next ? router.replace(next) : undefined)} />
            {account.customer ? <SignOut /> : null}
          </div>
        ) : account === null ? (
          <SignIn onMood={(mood, length) => setGuide({ mood, length })} onSignedIn={({ customer }) => (customer && next ? router.replace(next) : undefined)} />
        ) : (
          <div className="grid gap-5" role="status" aria-label={t("loading")}>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}
      </GuideBoard>
    </div>
  )
}
