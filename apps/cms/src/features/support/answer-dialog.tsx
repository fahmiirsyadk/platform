"use client"

import { SupportAnswer, type SupportCase } from "@rent/domain"
import { toast } from "@rent/ui"
import { Button, FormDialog, LongField } from "@rent/ui/dashboard"
import { Exit } from "effect"
import { OrderLink } from "@/components/list"
import { answerSupportAtom, closeSupportAtom, staffKey, supportAtom } from "@/lib/api"
import { useAtomRefresh, useSetAtom } from "@/lib/atoms"
import { problemsIn, useForm } from "@/lib/form"
import { failureOf, messageOf } from "@/lib/messages"
import { Conversation } from "./conversation"

export function AnswerDialog({ item, onClose }: { readonly item: SupportCase; readonly onClose: () => void }) {
  const answer = useSetAtom(answerSupportAtom, { mode: "promiseExit" })
  const close = useSetAtom(closeSupportAtom, { mode: "promiseExit" })
  const refresh = useAtomRefresh(supportAtom)
  const form = useForm({ initial: { text: "" } })
  const after = item.notes.at(-1)?.id ?? ""
  const finish = (exit: Exit.Exit<unknown, unknown>, done: string) => {
    if (Exit.isSuccess(exit)) {
      toast(done)
      onClose()
      return "leaving" as const
    }
    refresh()
    return { message: messageOf(failureOf(exit)) }
  }
  const at = { params: { code: item.orderCode }, ...staffKey }
  return (
    <FormDialog
      wide
      title={`Laporan ${item.customer}`}
      note={
        <>
          Pesanan <OrderLink code={item.orderCode} />
        </>
      }
      submit="Kirim jawaban"
      sending={form.sending}
      message={form.message}
      formRef={form.ref}
      onSubmit={form.onSubmit({
        check: ({ text }) => ({ text: problemsIn<keyof SupportAnswer>(SupportAnswer, { text, after }).text }),
        send: async ({ text }) => finish(await answer({ ...at, payload: { text, after } }), "Jawabannya dikirim"),
      })}
      onClose={onClose}
    >
      <Conversation notes={item.notes} customer={item.customer} />
      <LongField {...form.text("text")} label="Jawaban" hint="Dikirim ke email dan WhatsApp pelanggan, dan tampil di halaman pesanannya" rows={4} />
      {item.state === "waiting" ? (
        <div className="flex flex-wrap items-center gap-x-2 text-small text-ink-soft">
          Sudah beres lewat telepon?
          <Button tone="link" size="inline" disabled={form.sending} onClick={() => void form.submit({ check: () => ({}), send: async () => finish(await close({ ...at, payload: { after } }), "Laporannya ditandai selesai") })}>
            Tandai selesai tanpa jawaban
          </Button>
        </div>
      ) : null}
    </FormDialog>
  )
}
