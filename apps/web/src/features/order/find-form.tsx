"use client"

import { orderCodeRules, typedOrderCode } from "@rent/domain"
import { Button, TextField, textLinkClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { type Guide, GuideBoard } from "@/components/guide-board"
import { useCurrentAccount } from "@/features/account/current"
import { Link } from "@/i18n/navigation"
import { useForm } from "@/lib/form"
import { useGo } from "@/lib/use-go"

const { prefix, length } = orderCodeRules

export function FindForm() {
  const t = useTranslations("checkout.find")
  const invite = useTranslations("account.invite")
  const { going, go } = useGo()
  const account = useCurrentAccount()
  const form = useForm({ initial: { kode: "" } })
  const [mood, setMood] = useState<Guide["mood"]>("idle")
  const { value, error } = form.text("kode")
  return (
    <GuideBoard guide={{ mood, length: value.length * 2 }}>
      <form
        ref={form.ref}
        noValidate
        className="grid gap-5"
        onSubmit={form.onSubmit({
          check: ({ kode }) => {
            const wrong = kode === "" ? t("required") : kode.length !== length ? t("short", { length }) : undefined
            setMood(wrong ? "lost" : "picked")
            return { kode: wrong }
          },
          send: ({ kode }) => go(`/pesanan/${prefix}${kode}`),
        })}
      >
        <TextField
          label={t("code")}
          lead={prefix}
          name="kode"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
          placeholder="7K2M9QX4TB"
          enterKeyHint="go"
          value={value}
          error={error}
          note={t("hint", { length })}
          onChange={(event) => {
            const kode = typedOrderCode(event.currentTarget.value)
            form.set({ kode })
            setMood(kode === "" ? "idle" : "typing")
          }}
        />
        <Button type="submit" tone="brand" size="lg" busy={going && t("tracking")} className="w-full">
          {t("track")}
        </Button>
      </form>
      <p className="mt-5 flex flex-wrap items-center justify-between gap-x-4 border-t border-line pt-4">
        {account ? null : <span className="font-semibold">{t("lost")}</span>}
        <Link href="/masuk" className={textLinkClass()}>
          {account ? invite("signedIn") : invite("signedOut")}
        </Link>
      </p>
    </GuideBoard>
  )
}
