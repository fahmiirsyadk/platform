"use client"

import { type StaffRole, TeamChange, type TeamMember } from "@rent/domain"
import { toast } from "@rent/ui"
import { FormDialog, Notice, SelectField, TextField } from "@rent/ui/dashboard"
import { Exit } from "effect"
import { removeMemberAtom, saveMemberAtom, staffKey } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { problemsIn, useForm } from "@/lib/form"
import { failureOf, messageOf } from "@/lib/messages"
import { roleHint, roleLabel } from "@/lib/labels"

const roles: ReadonlyArray<StaffRole> = ["operations", "finance", "content", "admin"]

interface Fields {
  readonly contact: string
  readonly name: string
  readonly role: StaffRole | ""
}

export function MemberDialog({ member, onClose }: { readonly member: TeamMember | null; readonly onClose: () => void }) {
  const save = useSetAtom(saveMemberAtom, { mode: "promiseExit" })
  const form = useForm<Fields>({ initial: { contact: member?.contact ?? "", name: member?.name ?? "", role: member?.role ?? "" } })
  const { role } = form.values
  const isNew = member === null
  const steps = {
    check: (values: Fields) => ({ ...problemsIn<keyof TeamChange>(TeamChange, { ...values, isNew }), role: values.role === "" ? "Pilih perannya" : undefined }),
    send: async (values: Fields) => {
      if (values.role === "") return { problems: { role: "Pilih perannya" } }
      const exit = await save({ payload: { contact: values.contact, name: values.name.trim(), role: values.role, isNew }, ...staffKey })
      if (!Exit.isSuccess(exit)) return { message: messageOf(failureOf(exit)) }
      toast(isNew ? "Staf ditambahkan" : "Staf diubah")
      onClose()
      return "leaving" as const
    },
  }
  return (
    <FormDialog
      title={isNew ? "Tambah staf" : `Ubah ${member.name}`}
      note={isNew ? undefined : member.contact}
      submit={isNew ? "Tambah" : "Simpan"}
      disabled={!isNew && form.values.name.trim() === member.name && role === member.role}
      sending={form.sending}
      message={form.message}
      formRef={form.ref}
      onSubmit={form.onSubmit(steps)}
      onClose={onClose}
    >
      {isNew ? <TextField {...form.text("contact")} label="Email atau WhatsApp" hint="Kode masuknya dikirim ke sini" autoComplete="off" /> : null}
      <TextField {...form.text("name")} label="Nama" autoComplete="off" />
      <SelectField
        label="Peran"
        hint={role === "" ? undefined : roleHint[role]}
        options={roles.map((value) => ({ value, label: roleLabel[value] }))}
        value={role}
        error={form.problems.role}
        onValueChange={(next) => form.set({ role: roles.find((value) => value === next) ?? "" })}
      />
    </FormDialog>
  )
}

export function RemoveDialog({ member, onClose }: { readonly member: TeamMember; readonly onClose: () => void }) {
  const remove = useSetAtom(removeMemberAtom, { mode: "promiseExit" })
  const form = useForm({ initial: {} })
  const steps = {
    check: () => ({}),
    send: async () => {
      const exit = await remove({ payload: { contact: member.contact }, ...staffKey })
      if (!Exit.isSuccess(exit)) return { message: messageOf(failureOf(exit)) }
      toast(`Akses ${member.name} dicabut`)
      onClose()
      return "leaving" as const
    },
  }
  return (
    <FormDialog title={`Cabut akses ${member.name}`} note={member.contact} submit="Ya, cabut aksesnya" danger sending={form.sending} message={form.message} formRef={form.ref} onSubmit={form.onSubmit(steps)} onClose={onClose}>
      <Notice tone="warning">Semua layar staf langsung tertutup untuk orang ini, juga di perangkat yang sedang dipakai. Catatan pekerjaannya tetap tersimpan.</Notice>
    </FormDialog>
  )
}
