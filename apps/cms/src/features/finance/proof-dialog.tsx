"use client"

import type { StaffRefund } from "@rent/domain"
import { rupiah, toast } from "@rent/ui"
import { FormDialog, TextField } from "@rent/ui/dashboard"
import { Exit } from "effect"
import { refundSentAtom, staffKey } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { failureOf, messageOf } from "@/lib/messages"

export function ProofDialog({ refund, onClose }: { readonly refund: StaffRefund; readonly onClose: () => void }) {
  const send = useSetAtom(refundSentAtom, { mode: "promiseExit" })
  const form = useForm({ initial: { proof: "" } })
  const steps = {
    check: ({ proof }: { proof: string }) => ({ proof: proof.trim() === "" ? "Isi nomor bukti transfernya" : undefined }),
    send: async ({ proof }: { proof: string }) => {
      const exit = await send({ params: { id: refund.id }, payload: { proof: proof.trim() }, ...staffKey })
      if (Exit.isSuccess(exit)) {
        toast("Transfer dicatat")
        onClose()
        return "leaving" as const
      }
      return { message: messageOf(failureOf(exit)) }
    },
  }
  return (
    <FormDialog
      title="Sudah ditransfer"
      note={`${rupiah(refund.amount)} ke ${refund.account?.owner}, ${refund.account?.bank} ${refund.account?.number}`}
      submit="Catat transfer"
      sending={form.sending}
      message={form.message}
      formRef={form.ref}
      onSubmit={form.onSubmit(steps)}
      onClose={onClose}
    >
      <TextField {...form.text("proof")} label="Nomor bukti transfer" autoComplete="off" />
    </FormDialog>
  )
}
