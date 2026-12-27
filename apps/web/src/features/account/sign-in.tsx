"use client"

import { type Account, type Contact, accountRules, readContact } from "@rent/domain"
import { Alert, Button, DigitsField, type GuideMood, TextField, textLinkClass, toast } from "@rent/ui"
import { Exit } from "effect"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { errorOf, forAccount, requestCodeAtom, sandboxInboxAtom, signInAtom } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { useSecondsLeft } from "@/lib/use-seconds-left"
import { formatContact } from "./current"

interface Ticket {
  readonly contact: Contact
  readonly again: number
  readonly sample: string | null
}

const example = "contactExample" as const
type Notice = typeof example | "codeNotSent" | "codeNotSentWhatsapp"

function useCodeRequest() {
  const language = useLocale()
  const request = useSetAtom(requestCodeAtom, { mode: "promiseExit" })
  const inbox = useSetAtom(sandboxInboxAtom, { mode: "promiseExit" })
  return async (typed: string): Promise<Ticket | Notice> => {
    const contact = readContact(typed)
    if (!contact) return example
    const exit = await request({ payload: { contact: typed, language } })
    const error = Exit.isFailure(exit) ? errorOf(exit.cause) : undefined
    const wait = Exit.isSuccess(exit) ? accountRules.resendSeconds : error?._tag === "CodeTooSoon" ? error.seconds : null
    if (wait === null) return error?._tag === "ContactInvalid" ? example : contact.channel === "whatsapp" ? "codeNotSentWhatsapp" : "codeNotSent"
    const mail = await inbox({ payload: { contact: contact.value } })
    return { contact, again: Date.now() + wait * 1000, sample: Exit.isSuccess(mail) ? mail.value.code : null }
  }
}

interface StepProps {
  readonly onMood?: ((mood: GuideMood, length: number) => void) | undefined
}

function ContactStep({ onMood, onSent }: StepProps & { readonly onSent: (ticket: Ticket) => void }) {
  const t = useTranslations("account.signIn")
  const request = useCodeRequest()
  const form = useForm({ initial: { contact: "" } })
  const field = form.text("contact")
  const steps = {
    check: ({ contact }: { contact: string }) => {
      const wrong = readContact(contact) ? undefined : t(example)
      if (wrong) onMood?.("lost", contact.length)
      return { contact: wrong }
    },
    send: async ({ contact }: { contact: string }) => {
      const ticket = await request(contact)
      if (typeof ticket === "string") return ticket === example ? { problems: { contact: t(example) } } : { message: t(ticket) }
      onSent(ticket)
    },
  }
  return (
    <form ref={form.ref} noValidate onSubmit={form.onSubmit(steps)} className="grid gap-5">
      <TextField
        {...field}
        label={t("contact")}
        note={t("contactHint", { count: accountRules.codeLength })}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        placeholder={t("contactPlaceholder")}
        onChange={(event) => {
          field.onChange(event)
          onMood?.(event.currentTarget.value === "" ? "idle" : "typing", event.currentTarget.value.length)
        }}
      />
      {form.message ? <Alert tone="error">{form.message}</Alert> : null}
      <Button type="submit" tone="brand" size="lg" disabled={form.sending} className="w-full">
        {form.sending ? t("sending") : t("send")}
      </Button>
      <dl className="grid gap-4 border-t border-line pt-5">
        {(["first", "ordered"] as const).map((key) => (
          <div key={key}>
            <dt className="font-semibold">{t(`${key}.ask`)}</dt>
            <dd className="text-pretty text-ink-soft">{t(`${key}.answer`)}</dd>
          </div>
        ))}
      </dl>
    </form>
  )
}

function CodeStep({ ticket, onMood, onTicket, onBack, onSignedIn }: StepProps & { readonly ticket: Ticket; readonly onTicket: (ticket: Ticket) => void; readonly onBack: () => void; readonly onSignedIn: (account: Account) => void }) {
  const t = useTranslations("account.signIn")
  const request = useCodeRequest()
  const signIn = useSetAtom(signInAtom, { mode: "promiseExit" })
  const wait = useSecondsLeft(ticket.again) ?? 0
  const form = useForm({ initial: { code: "" } })
  const { contact, sample } = ticket

  const steps = {
    check: ({ code }: { code: string }) => ({ code: code.length < accountRules.codeLength ? t("codeDigits", { count: accountRules.codeLength }) : undefined }),
    send: async ({ code }: { code: string }) => {
      const exit = await signIn({ payload: { contact: contact.value, code }, ...forAccount })
      if (Exit.isSuccess(exit)) {
        toast(t("signedIn"))
        onSignedIn(exit.value)
        return "leaving" as const
      }
      const error = errorOf(exit.cause)
      onMood?.("lost", code.length)
      if (error?._tag !== "CodeInvalid") return { message: t("signInFailed") }
      return { problems: { code: error.left > 0 ? t("wrongCode", { left: error.left }) : t("expired") } }
    },
  }

  return (
    <form ref={form.ref} noValidate onSubmit={form.onSubmit(steps)} className="grid gap-5">
      <p className="flex flex-wrap items-center justify-between gap-x-4">
        <span className="min-w-0">
          {t.rich(contact.channel === "whatsapp" ? "sentWhatsapp" : "sentEmail", { contact: formatContact(contact.value, contact.channel), strong: (chunks) => <strong className="font-semibold break-words">{chunks}</strong> })}
        </span>
        <button type="button" onClick={onBack} className={textLinkClass("text-small")}>
          {t("change")}
        </button>
      </p>
      <DigitsField
        label={t("codeLabel", { count: accountRules.codeLength })}
        name="code"
        autoComplete="one-time-code"
        autoFocus
        placeholder={t("codePlaceholder")}
        groups={[3, 3]}
        clean={(digits) => digits.slice(0, accountRules.codeLength)}
        {...form.choice("code")}
        action={
          sample && form.values.code === "" ? (
            <button type="button" onClick={() => form.set({ code: sample })} className={textLinkClass("text-small")}>
              {t("fillTest")}
            </button>
          ) : null
        }
      />
      {form.message ? <Alert tone="error">{form.message}</Alert> : null}
      <Button type="submit" tone="brand" size="lg" disabled={form.sending} className="w-full">
        {form.sending ? t("checking") : t("signIn")}
      </Button>
      <p className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-small">
        {t("notArrived")}
        {wait > 0 ? (
          <span className="tnum text-ink-soft">{t("resendIn", { wait })}</span>
        ) : (
          <button
            type="button"
            className={textLinkClass("text-small")}
            onClick={async () => {
              const next = await request(contact.value)
              if (typeof next === "string") toast(t(next))
              else onTicket(next)
            }}
          >
            {t("resend")}
          </button>
        )}
      </p>
    </form>
  )
}

export function SignIn({ onSignedIn, onMood }: StepProps & { readonly onSignedIn: (account: Account) => void }) {
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const sent = (next: Ticket) => {
    setTicket(next)
    onMood?.("picked", 0)
  }
  if (!ticket) return <ContactStep onMood={onMood} onSent={sent} />
  return (
    <CodeStep
      key={ticket.again}
      ticket={ticket}
      onMood={onMood}
      onTicket={sent}
      onBack={() => {
        setTicket(null)
        onMood?.("idle", 0)
      }}
      onSignedIn={onSignedIn}
    />
  )
}
