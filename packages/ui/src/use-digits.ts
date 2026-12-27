import { useLayoutEffect, useRef, useState } from "react"

interface DigitsOptions {
  readonly value: string
  readonly onValueChange: (digits: string) => void
  readonly format: (digits: string) => string
  readonly clean?: ((digits: string) => string) | undefined
}

export function useDigits({ value, onValueChange, format, clean }: DigitsOptions) {
  const ref = useRef<HTMLInputElement>(null)
  const [after, setAfter] = useState<{ readonly digits: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !after || document.activeElement !== el) return
    let at = el.value.length
    for (let left = after.digits; at > 0 && left > 0; at -= 1) if (/\d/.test(el.value[at - 1] ?? "")) left -= 1
    el.setSelectionRange(at, at)
  }, [after])
  return {
    ref,
    inputMode: "numeric" as const,
    value: format(value),
    onChange: (event: { readonly currentTarget: HTMLInputElement }) => {
      const { value: typed, selectionStart } = event.currentTarget
      const digits = typed.replace(/\D/g, "")
      setAfter({ digits: typed.slice(selectionStart ?? typed.length).replace(/\D/g, "").length })
      onValueChange(clean ? clean(digits) : digits)
    },
  }
}

export const spaced = (digits: string, groups: ReadonlyArray<number>): string => {
  const parts: Array<string> = []
  let at = 0
  for (const size of groups) {
    if (at >= digits.length) break
    parts.push(digits.slice(at, at + size))
    at += size
  }
  return [...parts, digits.slice(at)].filter(Boolean).join(" ")
}
