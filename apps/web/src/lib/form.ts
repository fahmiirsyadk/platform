import { Schema } from "effect"
import { enterField } from "@rent/ui"
import { useLocale } from "next-intl"
import { type FormEvent, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { problemInEnglish } from "@/i18n/problems"

export type Problems<T> = { readonly [K in keyof T]?: string | undefined }

export function problemsIn<K extends string>(schema: Parameters<typeof Schema.toStandardSchemaV1>[0], value: { readonly [P in K]: unknown }): Partial<Record<K, string>> {
  const result = Schema.toStandardSchemaV1(schema, { parseOptions: { errors: "all" } })["~standard"].validate(value)
  if (result instanceof Promise || !result.issues) return {}
  const found: Partial<Record<K, string>> = {}
  for (const { path, message } of result.issues) {
    const [step] = path ?? []
    const key = String(typeof step === "object" ? step.key : step) as K
    found[key] ??= message
  }
  return found
}

export function useProblems(): typeof problemsIn {
  const language = useLocale()
  return <K extends string>(schema: Parameters<typeof problemsIn>[0], value: { readonly [P in K]: unknown }) => {
    const found = problemsIn<K>(schema, value)
    if (language === "id") return found
    const inEnglish: Partial<Record<K, string>> = {}
    for (const key of Object.keys(found) as Array<K>) {
      const message = found[key]
      if (message !== undefined) inEnglish[key] = problemInEnglish[message] ?? message
    }
    return inEnglish
  }
}

type Sent<T> = void | "leaving" | { readonly problems?: Problems<T>; readonly message?: string; readonly tag?: string }

export interface FormSteps<T> {
  readonly check: (values: T) => Problems<T>
  readonly send: (values: T) => Sent<T> | Promise<Sent<T>>
}

interface State<T> {
  readonly typed: Partial<T>
  readonly problems: Problems<T>
  readonly message: string | null
  readonly tag: string | null
  readonly sending: boolean
}

const center = (field: HTMLElement | null | undefined) => (field?.closest(".field, .address-card") ?? field)?.scrollIntoView({ block: "center" })

export function useForm<T extends object>({ initial, known }: { readonly initial: T; readonly known?: Partial<T> }) {
  const ref = useRef<HTMLElement>(null)
  const [state, setState] = useState<State<T>>({ typed: {}, problems: {}, message: null, tag: null, sending: false })
  const values: T = { ...initial, ...known, ...state.typed }

  const set = (change: Partial<T>) => setState((now) => ({ ...now, typed: { ...now.typed, ...change }, problems: { ...now.problems, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }, message: null, tag: null }))

  const fail = (problems: Problems<T>, message: string | null, tag: string | null = null) => {
    flushSync(() => setState((now) => ({ ...now, problems, message, tag, sending: false })))
    const wrong = ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")
    wrong?.focus({ preventScroll: true })
    center(wrong)
  }

  const goTo = (key: keyof T & string) => {
    const field = ref.current?.querySelector<HTMLElement>(`[name="${key}"]`)
    if (!field) return
    center(field)
    enterField(field)
  }

  const submit = async ({ check, send }: FormSteps<T>) => {
    if (state.sending) return
    const problems = check(values)
    if (Object.values(problems).some(Boolean)) return fail(problems, null)
    setState((now) => ({ ...now, problems: {}, message: null, tag: null, sending: true }))
    const sent = await send(values)
    if (sent === "leaving") return
    if (sent) return fail(sent.problems ?? {}, sent.message ?? null, sent.tag ?? null)
    setState((now) => ({ ...now, sending: false }))
  }

  return {
    ref: ref as React.RefObject<never>,
    values,
    problems: state.problems,
    message: state.message,
    tag: state.tag,
    sending: state.sending,
    set,
    submit,
    goTo,
    onSubmit: (steps: FormSteps<T>) => (event: FormEvent) => {
      event.preventDefault()
      void submit(steps)
    },
    text: <K extends keyof T & string>(key: K) => ({
      name: key,
      value: values[key] as string,
      error: state.problems[key],
      onChange: (event: { readonly currentTarget: { readonly value: string } }) => set({ [key]: event.currentTarget.value } as unknown as Partial<T>),
    }),
    choice: <K extends keyof T & string>(key: K) => ({
      name: key,
      value: values[key],
      error: state.problems[key],
      onValueChange: (next: T[K]) => set({ [key]: next } as unknown as Partial<T>),
    }),
  }
}
