"use client"

import type { StaffAction } from "@rent/domain"
import { rupiah, toast } from "@rent/ui"
import { FormDialog, LongField, MoneyField, Notice, TextField } from "@rent/ui/dashboard"
import { Exit } from "effect"
import { type ReactNode, useCallback, useState } from "react"
import { type Command, needsForm, payloadFor } from "@/lib/actions"
import { actAtom, staffKey } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { failureOf, messageOf } from "@/lib/messages"

const emptyInput = { receipt: "", charge: "", note: "" }
type Fields = typeof emptyInput

function confirmLabel(command: Command, charge: number): string {
  if (command.action === "inspect") return charge > 0 ? "Catat ganti rugi" : "Catat pemeriksaan"
  if (command.action === "cancel") return "Ya, batalkan pesanan"
  if (command.action === "reject_return") return "Ya, tolak pengembalian"
  return command.label
}

function CommandDialog({ command, code, onRun, onClose }: { readonly command: Command; readonly code: string; readonly onRun: (payload: StaffAction) => Promise<string | null>; readonly onClose: () => void }) {
  const form = useForm({ initial: emptyInput })
  const charge = Number(form.values.charge || "0")
  const steps = {
    check: (values: Fields) => ({
      receipt: command.action === "ship" && values.receipt.trim() === "" ? "Isi nomor resinya" : undefined,
      note: command.action === "inspect" && values.note.trim() === "" ? "Tulis catatan pemeriksaannya" : undefined,
    }),
    send: async (values: Fields) => {
      const message = await onRun(payloadFor(command.action, { receipt: values.receipt, charge: Number(values.charge || "0"), note: values.note }))
      return message ? { message } : ("leaving" as const)
    },
  }
  return (
    <FormDialog
      title={command.label}
      note={`Pesanan ${code}`}
      submit={confirmLabel(command, charge)}
      danger={command.irreversible !== undefined || charge > 0}
      sending={form.sending}
      message={form.message}
      formRef={form.ref}
      onSubmit={form.onSubmit(steps)}
      onClose={onClose}
    >
      {command.irreversible ? <Notice tone="warning">{command.irreversible}</Notice> : null}
      {command.action === "ship" ? <TextField {...form.text("receipt")} label="Nomor resi" placeholder="JX1234567890" autoComplete="off" /> : null}
      {command.action === "inspect" ? (
        <>
          <LongField {...form.text("note")} label="Catatan pemeriksaan" placeholder="Modem lengkap, layar baret sedikit" />
          <MoneyField {...form.choice("charge")} label="Ganti rugi" hint="Kosongkan kalau modem lengkap dan baik" />
          {charge > 0 ? <Notice tone="warning">Pelanggan diminta ganti rugi {rupiah(charge)}. Tidak bisa diurungkan.</Notice> : null}
        </>
      ) : null}
      {command.action === "cancel" ? <LongField {...form.text("note")} label="Alasan (boleh kosong)" /> : null}
    </FormDialog>
  )
}

interface OrderCommands {
  readonly start: (code: string, command: Command) => void
  readonly busy: string | null
  readonly error: { readonly code: string; readonly message: string } | null
  readonly dialog: ReactNode
}

export function useOrderCommands({ onFailed }: { readonly onFailed: () => void }): OrderCommands {
  const act = useSetAtom(actAtom, { mode: "promiseExit" })
  const [open, setOpen] = useState<{ readonly code: string; readonly command: Command } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<OrderCommands["error"]>(null)

  const run = useCallback(
    async (code: string, command: Command, payload: StaffAction): Promise<string | null> => {
      const exit = await act({ params: { code }, payload, ...staffKey })
      if (Exit.isSuccess(exit)) {
        toast(`${command.label}: ${code} tercatat`)
        return null
      }
      onFailed()
      return messageOf(failureOf(exit))
    },
    [act, onFailed],
  )
  const start = useCallback(
    async (code: string, command: Command) => {
      if (needsForm(command.action) || command.irreversible) return setOpen({ code, command })
      setBusy(code)
      setError(null)
      const message = await run(code, command, payloadFor(command.action, { receipt: "", charge: 0, note: "" }))
      setError(message ? { code, message } : null)
      setBusy(null)
    },
    [run],
  )
  return {
    start,
    busy,
    error,
    dialog: open ? (
      <CommandDialog
        command={open.command}
        code={open.code}
        onClose={() => setOpen(null)}
        onRun={async (payload) => {
          const message = await run(open.code, open.command, payload)
          if (!message) setOpen(null)
          return message
        }}
      />
    ) : null,
  }
}
