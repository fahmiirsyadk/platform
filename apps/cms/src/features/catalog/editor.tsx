"use client"

import type { CatalogData, CatalogEntry, CatalogKind } from "@rent/domain"
import { toast } from "@rent/ui"
import { CheckField, DateField, Fields, FormDialog, LayoutField, LongField, ManyField, MoneyField, NumberField, PhotoField, SelectField, SwitchField, TextField, WordsField } from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { addMediaAtom, catalogKey, mediaAtom, mediaKey, saveCatalogAtom } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { shrink } from "@/lib/image"
import { failureOf, messageOf, notPhoto } from "@/lib/messages"
import { type FieldSpec, type Value, type Values, bodyOf, cutOf, describe, fieldsFor, fixedKinds, focusFor, fullWidth, heroRatio, itemOf, kinds, ordered, photosIn, problemsOf, valuesOf } from "./form"

interface PhotoInputProps {
  readonly kind: CatalogKind
  readonly before: unknown
  readonly field: FieldSpec
  readonly data: CatalogData
  readonly values: Values
  readonly error: string | undefined
  readonly full: boolean
  readonly onChange: (change: Values) => void
}

function PhotoInput({ kind, before, field, data, values, error, full, onChange }: PhotoInputProps) {
  const { path, label, hint, focus, optional, frames = [] } = field
  const add = useSetAtom(addMediaAtom, { mode: "promiseExit" })
  const uploaded = Option.getOrElse(AsyncResult.value(useAtomValue(mediaAtom)), () => [])
  const upload = async (file: File) => {
    const payload = await shrink(file)
    if (!payload) return { problem: notPhoto }
    const exit = await add({ payload, ...mediaKey })
    return Exit.isSuccess(exit) ? { src: exit.value.src } : { problem: messageOf(failureOf(exit)) }
  }
  return (
    <PhotoField
      label={optional ? `${label} (boleh kosong)` : label}
      hint={hint}
      error={error}
      full={full}
      optional={optional === true}
      value={String(values[path] ?? "")}
      options={[...new Set([...uploaded.map(({ src }) => src), ...photosIn(data)])]}
      onUpload={upload}
      frames={frames.map((frame) => ({ ...frame, ...cutOf(kind, path, values[path], before) }))}
      onValueChange={(src) => onChange({ [path]: src, ...(focus ? { [focus]: focusFor(field, src, before) } : {}) })}
      {...(focus ? { focus: String(values[focus] ?? ""), onFocusChange: (point: string) => onChange({ [focus]: point }) } : {})}
    />
  )
}

interface LayoutInputProps extends Omit<PhotoInputProps, "data" | "full"> {}

function LayoutInput({ kind, before, field: { path, label, hint }, values, error, onChange }: LayoutInputProps) {
  const photo = (side: "left" | "right") => ({ src: String(values[`${side}.src`] ?? ""), focus: String(values[`${side}.focus`] ?? ""), ...cutOf(kind, `${side}.src`, values[`${side}.src`], before) })
  return (
    <LayoutField
      label={label}
      hint={hint}
      error={error}
      ratio={heroRatio}
      value={String(values[path] ?? "")}
      parts={[{ label: "Foto kiri", photo: photo("left") }, { label: "Tulisan", min: 28, tone: tones.find((tone) => tone === values.tone) ?? "paper" }, { label: "Foto kanan", photo: photo("right") }]}
      onValueChange={(next) => onChange({ [path]: next })}
    />
  )
}

const tones = ["brand", "sun", "ink", "paper"] as const

interface InputProps {
  readonly values: Values
  readonly field: FieldSpec
  readonly value: Value
  readonly error: string | undefined
  readonly full?: boolean
  readonly onChange: (value: Value) => void
}

function Input({ field, values, value, error, full = false, onChange }: InputProps) {
  const { label, type, choices = [], hint, optional = false, decimals = 0, signed = false } = field
  const text = String(value)
  const shared = { label: optional === true ? `${label} (boleh kosong)` : label, hint, error, full }
  switch (type) {
    case "many":
      return <ManyField {...shared} options={choices} value={value as ReadonlyArray<string>} onValueChange={onChange} />
    case "check":
      return <CheckField {...shared} label={label} checked={text !== ""} onCheckedChange={(next) => onChange(next ? "ya" : "")} />
    case "pick":
      return <SelectField {...shared} options={choices} value={text} optional={optional === true} onValueChange={onChange} />
    case "long":
      return <LongField {...shared} full value={text} onChange={(event) => onChange(event.currentTarget.value)} />
    case "money":
      return <MoneyField {...shared} value={text} onValueChange={onChange} />
    case "number":
      return <NumberField {...shared} decimals={decimals} signed={signed} value={text} onValueChange={onChange} />
    case "words":
      return <WordsField {...shared} full value={text === "" ? [] : text.split(", ")} onValueChange={(words) => onChange(words.join(", "))} />
    case "date":
      return <DateField {...shared} value={text} min={field.after ? String(values[field.after] ?? "") || undefined : undefined} onValueChange={onChange} />
    default:
      return <TextField {...shared} autoComplete="off" value={text} onChange={(event) => onChange(event.currentTarget.value)} />
  }
}

interface EditorProps {
  readonly kind: CatalogKind
  readonly entry?: CatalogEntry | undefined
  readonly data: CatalogData
  readonly start?: Values
  readonly nextPosition: number
  readonly onClose: () => void
}

export function CatalogEditor({ kind, entry, data, start = {}, nextPosition, onClose }: EditorProps) {
  const save = useSetAtom(saveCatalogAtom, { mode: "promiseExit" })
  const before = entry?.item.body
  const named = kinds.find((k) => k.kind === kind)!
  const form = useForm<Values>({ initial: { active: entry && !entry.active ? "" : "ya", position: String(entry?.position ?? nextPosition), ...start, ...(before ? valuesOf(fieldsFor(kind, data, valuesOf([{ path: "plan.kind", label: "", type: "text" }, { path: "at", label: "", type: "text" }, { path: "plan.area", label: "", type: "text" }, { path: "plan.data", label: "", type: "text" }], before)), before) : {}) } })
  const all = fieldsFor(kind, data, form.values)
  const fields = entry ? all.filter(({ fixed }) => !fixed) : all
  const at = entry ? describe(entry.item, data) : null
  const shown = fields.filter(({ type }) => type !== "point")
  const spread = ordered.includes(kind) ? [...shown, { path: "position", label: "Urutan tampil", type: "number", hint: kind === "campaign" ? "Kalau dua acara berjalan bersamaan, yang paling kecil yang tampil" : "Yang kecil lebih dulu" } as const] : shown
  const full = fullWidth(spread)
  const steps = {
    check: (values: Values) => problemsOf(kind, all, values, bodyOf(kind, all, values, before)),
    send: async (values: Values) => {
      const exit = await save({
        payload: { entry: { item: itemOf(kind, bodyOf(kind, all, values, before)), active: fixedKinds.includes(kind) || values.active !== "", position: Math.max(0, Math.trunc(Number(values.position)) || 0) }, isNew: !entry },
        ...catalogKey,
      })
      if (!Exit.isSuccess(exit)) return { message: messageOf(failureOf(exit)) }
      toast(entry ? "Perubahan disimpan" : `${named.title} baru ditambahkan`)
      onClose()
      return "leaving" as const
    },
  }
  return (
    <FormDialog
      wide
      title={at ? `Ubah ${kind === "plan" ? `${at.detail} ` : ""}${at.name}` : `Tambah ${named.one}`}
      submit="Simpan"
      sending={form.sending}
      message={form.message}
      formRef={form.ref}
      onSubmit={form.onSubmit(steps)}
      onClose={onClose}
    >
      <Fields>
        {spread.map((field) => field.type === "photo" ? (
          <PhotoInput key={field.path} kind={kind} before={before} field={field} data={data} values={form.values} full={full.has(field.path)} error={form.problems[field.path]} onChange={form.set} />
        ) : field.type === "layout" ? (
          <LayoutInput key={field.path} kind={kind} before={before} field={field} values={form.values} error={form.problems[field.path]} onChange={form.set} />
        ) : (
          <Input key={field.path} field={field} values={form.values} full={full.has(field.path)} value={form.values[field.path] ?? (field.type === "many" ? [] : "")} error={form.problems[field.path]} onChange={(value) => form.set({ [field.path]: value })} />
        ))}
        {fixedKinds.includes(kind) ? null : <SwitchField label={kind === "campaign" ? "Acara dinyalakan" : "Tampil di platform"} {...(kind === "campaign" ? { hint: "Tampil sendiri di antara kedua tanggalnya" } : {})} checked={form.values.active !== ""} onCheckedChange={(next) => form.set({ active: next ? "ya" : "" })} />}
      </Fields>
    </FormDialog>
  )
}
