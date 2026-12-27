import { Schema } from "effect"
import { type FormEvent, useRef, useState } from "react"

export type Problems<T> = { readonly [K in keyof T]?: string | undefined }

export function problemsIn<K extends string>(schema: Parameters<typeof Schema.toStandardSchemaV1>[0], value: { readonly [P in K]: unknown }): Partial<Record<K, string>> {
  const result = Schema.toStandardSchemaV1(schema, { parseOptions: { errors: "all" } })["~standard"].validate(value)
  if (result instanceof Promise || !result.issues) return {}
  const found: Partial<Record<K, string>> = {}
  for (const { path, message } of result.issues) {
    const steps = (path ?? []).map((step) => String(typeof step === "object" ? step.key : step))
    found[steps[0] as K] ??= message
    found[steps.join(".") as K] ??= message
  }
  return found
}

type Sent<T> = void | "leaving" | { readonly problems?: Problems<T>; readonly message?: string }

export interface FormSteps<T> {
  readonly check: (values: T) => Problems<T>
  readonly send: (values: T) => Sent<T> | Promise<Sent<T>>
}

interface State<T> {
  readonly typed: Partial<T>
  readonly problems: Problems<T>
  readonly message: string | null
  readonly sending: boolean
}

export function useForm<T extends object>({ initial, known }: { readonly initial: T; readonly known?: Partial<T> }) {
  const ref = useRef<HTMLElement>(null)
  const [state, setState] = useState<State<T>>({ typed: {}, problems: {}, message: null, sending: false })
  const values: T = { ...initial, ...known, ...state.typed }

  const set = (change: Partial<T>) => setState((now) => ({ ...now, typed: { ...now.typed, ...change }, problems: { ...now.problems, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }, message: null }))

  const fail = (problems: Problems<T>, message: string | null) => {
    setState((now) => ({ ...now, problems, message, sending: false }))
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus())
  }

  const submit = async ({ check, send }: FormSteps<T>) => {
    if (state.sending) return
    const problems = check(values)
    if (Object.values(problems).some(Boolean)) return fail(problems, null)
    setState((now) => ({ ...now, problems: {}, message: null, sending: true }))
    const sent = await send(values)
    if (sent === "leaving") return
    if (sent) return fail(sent.problems ?? {}, sent.message ?? null)
    setState((now) => ({ ...now, sending: false }))
  }

  return {
    ref: ref as React.RefObject<never>,
    values,
    problems: state.problems,
    message: state.message,
    sending: state.sending,
    set,
    submit,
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
      value: values[key],
      error: state.problems[key],
      onValueChange: (next: T[K]) => set({ [key]: next } as unknown as Partial<T>),
    }),
  }
}
