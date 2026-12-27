"use client"

import type { Order } from "@rent/domain"
import { Alert, Button, TextField, textLinkClass } from "@rent/ui"
import { Exit } from "effect"
import { useTranslations } from "next-intl"
import { useOpenAccount } from "@/features/account/open"
import { errorOf, forOrder, submitReturnAtom } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"

export function ReturnForm({ order }: { readonly order: Order }) {
  const t = useTranslations("checkout.returnForm")
  const submit = useSetAtom(submitReturnAtom, { mode: "promiseExit" })
  const openAccount = useOpenAccount()
  const form = useForm({ initial: { receipt: "" } })
  return (
    <form
      ref={form.ref}
      className="grid gap-4 md:grid-cols-[1fr_auto] md:items-stretch"
      noValidate
      onSubmit={form.onSubmit({
        check: ({ receipt }) => ({ receipt: receipt.trim().length < 5 ? t("receiptMin") : undefined }),
        send: async ({ receipt }) => {
          const exit = await submit({ ...forOrder(order.code), payload: { receipt: receipt.trim() } })
          if (Exit.isSuccess(exit)) return undefined
          const tag = errorOf(exit.cause)?._tag
          if (tag === "NotSignedIn") return { message: t("signInFirst"), tag }
          return { message: t("notSent") }
        },
      })}
    >
      <h2 className="text-lead font-semibold md:col-span-2">{order.status === "active" ? t("early") : t("title")}</h2>
      <TextField label={t("receipt")} placeholder="JM12345678" enterKeyHint="send" {...form.text("receipt")} />
      <Button type="submit" tone="brand" busy={form.sending && t("sending")} className="md:px-7">
        {t("send")}
      </Button>
      {form.message ? (
        <div className="md:col-span-2">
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
        </div>
      ) : null}
    </form>
  )
}
