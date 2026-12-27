"use client"

import { accountRules, readContact } from "@rent/domain"
import { toast } from "@rent/ui"
import { Button, DigitsField, Notice, TextField } from "@rent/ui/dashboard"
import { Exit } from "effect"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useAccount } from "@/features/session"
import { errorOf, requestCodeAtom, sandboxInboxAtom, signInAtom, signedKey } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { useSecondsLeft } from "@/lib/use-seconds-left"

interface Ticket {
  readonly contact: string
  readonly again: number
  readonly sample: string | null
}

const emailHint = "Pakai alamat email staf, contoh nama@reroute.id"

function useCodeRequest() {
  const request = useSetAtom(requestCodeAtom, { mode: "promiseExit" })
  const inbox = useSetAtom(sandboxInboxAtom, { mode: "promiseExit" })
  return async (contact: string): Promise<Ticket | "ContactInvalid" | "failed"> => {
    const exit = await request({ payload: { contact } })
    const error = Exit.isFailure(exit) ? errorOf(exit.cause) : undefined
    const wait = Exit.isSuccess(exit) ? accountRules.resendSeconds : error?._tag === "CodeTooSoon" ? error.seconds : null
    if (wait === null) return error?._tag === "ContactInvalid" ? "ContactInvalid" : "failed"
    const mail = await inbox({ payload: { contact } })
    return { contact, again: Date.now() + wait * 1000, sample: Exit.isSuccess(mail) ? mail.value.code : null }
  }
}

function EmailStep({ onSent }: { readonly onSent: (ticket: Ticket) => void }) {
  const request = useCodeRequest()
  const form = useForm({ initial: { contact: "" } })
  const field = form.text("contact")
  const steps = {
    check: ({ contact }: { contact: string }) => ({ contact: readContact(contact)?.channel === "email" ? undefined : emailHint }),
    send: async ({ contact }: { contact: string }) => {
      const sent = await request(contact.trim().toLowerCase())
      if (typeof sent === "object") return onSent(sent)
      if (sent === "ContactInvalid") return { problems: { contact: emailHint } }
      return { message: "Kode belum bisa dikirim sekarang. Coba lagi sebentar." }
    },
  }
  return (
    <form ref={form.ref} noValidate onSubmit={form.onSubmit(steps)} className="grid gap-4">
      <TextField {...field} label="Email staf" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus placeholder="nama@reroute.id" />
      {form.message ? <Notice tone="error">{form.message}</Notice> : null}
      <Button type="submit" tone="main" disabled={form.sending}>
        {form.sending ? "Mengirim kode" : "Kirim kode"}
      </Button>
    </form>
  )
}

function CodeStep({ ticket, onBack, onResent }: { readonly ticket: Ticket; readonly onBack: () => void; readonly onResent: (ticket: Ticket) => void }) {
  const router = useRouter()
  const signIn = useSetAtom(signInAtom, { mode: "promiseExit" })
  const request = useCodeRequest()
  const wait = useSecondsLeft(ticket.again) ?? 0
  const form = useForm({ initial: { code: "" } })
  const steps = {
    check: ({ code }: { code: string }) => ({ code: code.length < accountRules.codeLength ? `Kodenya ${accountRules.codeLength} angka` : undefined }),
    send: async ({ code }: { code: string }) => {
      const exit = await signIn({ payload: { contact: ticket.contact, code }, ...signedKey })
      if (Exit.isSuccess(exit)) {
        router.replace("/")
        return "leaving" as const
      }
      const error = errorOf(exit.cause)
      if (error?._tag !== "CodeInvalid") return { message: "Belum bisa masuk sekarang. Coba lagi sebentar." }
      return { problems: { code: error.left > 0 ? `Kodenya salah. Sisa ${error.left} kali coba.` : "Kodenya sudah tidak berlaku. Minta kode baru." } }
    },
  }
  return (
    <form ref={form.ref} noValidate onSubmit={form.onSubmit(steps)} className="grid gap-4">
      <p className="flex flex-wrap items-center justify-between gap-x-4 text-small">
        <span className="min-w-0">
          Kode dikirim ke <strong className="font-semibold break-words">{ticket.contact}</strong>
        </span>
        <Button tone="link" onClick={onBack}>
          Ganti
        </Button>
      </p>
      <DigitsField
        label={`Kode ${accountRules.codeLength} angka`}
        name="code"
        autoComplete="one-time-code"
        autoFocus
        placeholder="123 456"
        groups={[3, 3]}
        clean={(digits) => digits.slice(0, accountRules.codeLength)}
        {...form.choice("code")}
        action={
          ticket.sample && form.values.code === "" ? (
            <Button tone="link" size="inline" onClick={() => form.set({ code: ticket.sample ?? "" })}>
              Isi kode uji coba
            </Button>
          ) : null
        }
      />
      {form.message ? <Notice tone="error">{form.message}</Notice> : null}
      <Button type="submit" tone="main" disabled={form.sending}>
        {form.sending ? "Memeriksa" : "Masuk"}
      </Button>
      <p className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-small">
        Kodenya belum sampai?
        {wait > 0 ? (
          <span className="tnum text-ink-soft">Kirim ulang dalam {wait} detik</span>
        ) : (
          <Button
            tone="link"
            onClick={async () => {
              const sent = await request(ticket.contact)
              if (typeof sent === "object") onResent(sent)
              else toast("Kode belum bisa dikirim sekarang. Coba lagi sebentar.")
            }}
          >
            Kirim ulang
          </Button>
        )}
      </p>
    </form>
  )
}

export function SignInForm() {
  const account = useAccount()
  const router = useRouter()
  const [ticket, setTicket] = useState<Ticket | null>(null)
  useEffect(() => {
    if (account) router.replace("/")
  }, [account, router])
  return ticket ? <CodeStep key={ticket.again} ticket={ticket} onBack={() => setTicket(null)} onResent={setTicket} /> : <EmailStep onSent={setTicket} />
}
