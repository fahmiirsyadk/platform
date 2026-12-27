"use client"

import { type Account, Customer } from "@rent/domain"
import { Alert, Button, DigitsField, TextField, textLinkClass, toast } from "@rent/ui"
import { Exit } from "effect"
import { useTranslations } from "next-intl"
import { Flag } from "@/components/flag"
import { localDigits, phone, phoneGroups } from "@/features/order/phone"
import { errorOf, forAccount, saveProfileAtom, signOutAtom } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm, useProblems } from "@/lib/form"
import { formatContact, knownCustomer } from "./current"

interface RegisterProps {
  readonly account: Account
  readonly onDone: () => void
  readonly onSkip: () => void
}

export function Register({ account, onDone, onSkip }: RegisterProps) {
  const t = useTranslations("account.register")
  const problemsIn = useProblems()
  const isNew = account.customer === null
  const save = useSetAtom(saveProfileAtom, { mode: "promiseExit" })
  const signOut = useSetAtom(signOutAtom, { mode: "promiseExit" })
  const form = useForm({ initial: { name: "", email: "", whatsapp: "" }, known: knownCustomer(account) })
  const customerOf = (values: typeof form.values): Customer => ({ ...values, whatsapp: phone(values.whatsapp) })

  const steps = {
    check: (values: typeof form.values) => problemsIn<keyof Customer>(Customer, customerOf(values)),
    send: async (values: typeof form.values) => {
      const exit = await save({ payload: customerOf(values), ...forAccount })
      if (Exit.isFailure(exit)) return { message: errorOf(exit.cause)?._tag === "NotSignedIn" ? t("sessionEnded") : t("saveFailed") }
      toast(isNew ? t("created") : t("saved"))
      onDone()
    },
  }

  return (
    <form ref={form.ref} noValidate onSubmit={form.onSubmit(steps)} className="grid gap-5">
      <p className="flex flex-wrap items-center justify-between gap-x-4">
        <span className="min-w-0">
          {t.rich("with", { contact: formatContact(account.contact, account.channel), strong: (chunks) => <strong className="font-semibold break-words">{chunks}</strong> })}
        </span>
        {isNew ? (
          <button type="button" onClick={() => void signOut(forAccount)} className={textLinkClass("text-small")}>
            {t("change")}
          </button>
        ) : null}
      </p>
      <div className="fields">
        <TextField full label={t("name")} autoComplete="name" autoFocus placeholder={t("namePlaceholder")} {...form.text("name")} />
        {account.channel === "email" ? (
          <DigitsField
            full
            label={t("whatsapp")}
            type="tel"
            autoComplete="tel"
            lead={<><Flag code="ID" className="w-5" /> +62</>}
            placeholder={t("whatsappPlaceholder")}
            enterKeyHint="done"
            hint={t("whatsappHint")}
            groups={phoneGroups}
            clean={localDigits}
            {...form.choice("whatsapp")}
          />
        ) : (
          <TextField full label={t("email")} type="email" autoComplete="email" spellCheck={false} placeholder={t("emailPlaceholder")} enterKeyHint="done" hint={t("emailHint")} {...form.text("email")} />
        )}
      </div>
      {form.message ? <Alert tone="error">{form.message}</Alert> : null}
      <Button type="submit" tone="brand" size="lg" busy={form.sending && t("saving")} className="w-full">
        {isNew ? t("submit") : t("save")}
      </Button>
      <button type="button" onClick={onSkip} className={textLinkClass("min-h-11 justify-self-center text-small")}>
        {isNew ? t("later") : t("cancel")}
      </button>
    </form>
  )
}
