"use client"

import { type Language, type Order, SupportReport, type SupportThread, likelyTopic, supportTopics } from "@rent/domain"
import { Alert, Button, Chips, LongField, Sheet, textLinkClass, toast } from "@rent/ui"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useCurrentAccount } from "@/features/account/current"
import { useOpenAccount } from "@/features/account/open"
import { type Translate, useLocal } from "@/i18n/local"
import { errorOf, forSupport, reportProblemAtom, supportAtom } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { useForm, useProblems } from "@/lib/form"
import { useOrderWords } from "./copy"

const example = { connection: "connection", delivery: "delivery", return: "return", money: "money", other: "other" } as const

const clocks: Record<Language, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
}

const headline = ({ state, notes }: SupportThread, { customer }: Order, t: Translate<"order.support">): string => {
  switch (state) {
    case null:
      return t("empty")
    case "waiting":
      return t("waiting", { email: customer.email, whatsapp: customer.whatsapp })
    case "answered":
      return notes ? t("answered") : t("answeredSent")
    case "closed":
      return t("closed")
  }
}

export function SupportBoard({ order }: { readonly order: Order }) {
  const t = useTranslations("order.support")
  const { topicName } = useOrderWords()
  const { language } = useLocal()
  const clock = clocks[language]
  const thread = Option.getOrUndefined(AsyncResult.value(useAtomValue(supportAtom(order.code))))
  const account = useCurrentAccount()
  const openAccount = useOpenAccount()
  const [sheet, setSheet] = useState({ open: false, round: 0 })
  if (!thread) return null
  return (
    <section aria-labelledby="laporan" className="rounded-board bg-white p-6 lift-soft md:p-8">
      <h2 id="laporan" className="text-heading font-semibold">
        {t("title")}
      </h2>
      <p role="status" className="mt-2 max-w-[56ch] text-ink-soft">
        {headline(thread, order, t)}
      </p>
      {thread.notes && thread.notes.length > 0 ? (
        <ol aria-label={t("conversation")} className="mt-5">
          {thread.notes.map((note) => (
            <li key={note.id} className="grid gap-1 border-t border-line py-4">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{note.from === "staff" ? t("staff") : note.topic ? topicName(note.topic) : t("you")}</span>
                <time dateTime={new Date(note.at).toISOString()} className="tnum text-small text-ink-soft">
                  {clock.format(note.at)}
                </time>
              </p>
              <p className="max-w-[62ch] whitespace-pre-line wrap-anywhere">{note.text}</p>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button tone="white" onClick={() => setSheet(({ round }) => ({ open: true, round: round + 1 }))}>
          {thread.state === null ? t("report") : t("rewrite")}
        </Button>
        {thread.state !== null && !thread.notes && !account ? (
          <button type="button" onClick={() => openAccount()} className={textLinkClass()}>
            {t("signIn")}
          </button>
        ) : null}
      </div>
      <ReportSheet key={sheet.round} order={order} open={sheet.open} onOpenChange={(open) => setSheet(({ round }) => ({ open, round }))} />
    </section>
  )
}

function ReportSheet({ order, open, onOpenChange }: { readonly order: Order; readonly open: boolean; readonly onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("order.support")
  const { topicName } = useOrderWords()
  const problemsIn = useProblems()
  const report = useSetAtom(reportProblemAtom, { mode: "promiseExit" })
  const form = useForm<SupportReport>({ initial: { topic: likelyTopic(order.plan.kind, order.status), text: "" } })
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("report")}
      description={t("orderCode", { code: order.code })}
      footer={
        <Button type="submit" form="laporan-masalah" tone="brand" size="lg" disabled={form.sending}>
          {form.sending ? t("sending") : t("send")}
        </Button>
      }
    >
      <form
        id="laporan-masalah"
        ref={form.ref}
        noValidate
        className="grid gap-5"
        onSubmit={form.onSubmit({
          check: (values) => problemsIn<keyof SupportReport>(SupportReport, values),
          send: async (values) => {
            const exit = await report({ ...forSupport(order.code), payload: values })
            if (Exit.isSuccess(exit)) {
              toast(t("sent"))
              onOpenChange(false)
              return
            }
            const tag = errorOf(exit.cause)?._tag
            return { message: tag === "SupportBusy" ? t("busy") : t("failed") }
          },
        })}
      >
        <Chips label={t("about")} {...form.choice("topic")} options={supportTopics[order.plan.kind].map((value) => ({ value, label: topicName(value) }))} />
        <div className="fields">
          <LongField full label={t("problem")} rows={4} placeholder={t(`example.${example[form.values.topic]}`)} {...form.text("text")} />
        </div>
        {form.message ? <Alert tone="error">{form.message}</Alert> : null}
      </form>
    </Sheet>
  )
}
