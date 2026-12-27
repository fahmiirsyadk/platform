"use client"

import { type RefundAccount as Account, RefundAccount, type Order } from "@rent/domain"
import { Alert, Button, DigitsField, SelectField, TextField, textLinkClass } from "@rent/ui"
import { Exit } from "effect"
import { PayLogo, hasLogo } from "@/components/pay-logo"
import { useTranslations } from "next-intl"
import { useOpenAccount } from "@/features/account/open"
import { errorOf, forOrder, setRefundAccountAtom } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { type Problems, useForm, useProblems } from "@/lib/form"
import { banks, otherBank } from "@/content/provinces"

interface Values {
  readonly bank: string
  readonly bankName: string
  readonly number: string
  readonly owner: string
}

const accountOf = ({ bank, bankName, number, owner }: Values): Account => ({ bank: bank === otherBank ? bankName : bank, number, owner })

export function RefundAccountForm({ order }: { readonly order: Order }) {
  const t = useTranslations("checkout.refund")
  const problemsIn = useProblems()
  const pending = order.refunds.some((refund) => refund.state === "needs_account")
  const save = useSetAtom(setRefundAccountAtom, { mode: "promiseExit" })
  const openAccount = useOpenAccount()
  const form = useForm<Values>({ initial: { bank: "", bankName: "", number: "", owner: "" } })
  const { values } = form
  if (!pending) return null

  const check = (v: Values): Problems<Values> => {
    const found = problemsIn<keyof Account>(RefundAccount, accountOf(v))
    return {
      bank: v.bank === otherBank ? undefined : found.bank,
      bankName: v.bank === otherBank ? found.bank : undefined,
      number: found.number,
      owner: found.owner,
    }
  }

  return (
    <form
      ref={form.ref}
      noValidate
      aria-labelledby="rekening"
      className="grid gap-5 rounded-board bg-white p-6 lift-soft md:p-8"
      onSubmit={form.onSubmit({
        check,
        send: async (v) => {
          const exit = await save({ ...forOrder(order.code), payload: accountOf(v) })
          if (Exit.isSuccess(exit)) return "leaving"
          const tag = errorOf(exit.cause)?._tag
          if (tag === "NotSignedIn") return { message: t("signInFirst"), tag }
          return { message: tag === "RefundNotFound" ? t("noRefund") : t("notSaved") }
        },
      })}
    >
      <h2 id="rekening" className="text-heading font-semibold">
        {t("title")}
      </h2>
      <div className="fields">
        <SelectField label={t("bank")} placeholder={t("pickOrType")} options={banks} mark={(name) => (hasLogo(name) ? <PayLogo name={name} /> : null)} {...form.choice("bank")} />
        {values.bank === otherBank ? <TextField label={t("bankName")} autoComplete="off" placeholder={t("example.bank")} {...form.text("bankName")} /> : null}
        <DigitsField label={t("accountNumber")} autoComplete="off" placeholder="1234 5678 90" groups={[4, 4, 4, 4]} clean={(digits) => digits.slice(0, 18)} {...form.choice("number")} />
        <TextField
          full={values.bank !== otherBank}
          label={t("accountOwner")}
          hint={t("ownerHint")}
          autoComplete="off"
          placeholder={t("example.name")}
          enterKeyHint="done"
          {...form.text("owner")}
        />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" tone="brand" size="lg" busy={form.sending && t("saving")}>
          {t("save")}
        </Button>
      </div>
      {form.message ? (
        <Alert tone="error">
          <div className="grid justify-items-start gap-2">
            <span>{form.message}</span>
            {form.tag === "NotSignedIn" ? (
              <button type="button" onClick={() => openAccount()} className={textLinkClass()}>
                {t("signIn")}
              </button>
            ) : null}
          </div>
        </Alert>
      ) : null}
    </form>
  )
}
