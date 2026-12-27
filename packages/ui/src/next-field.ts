import type { KeyboardEvent } from "react"

export function enterField(field: HTMLElement): void {
  const list = matchMedia("(pointer: coarse)").matches ? field.closest(".field-pick")?.querySelector<HTMLElement>(".field-end") : null
  if (list) list.click()
  else if (field instanceof HTMLButtonElement) field.click()
  else field.focus({ preventScroll: true })
}

export function toNextField(from: HTMLElement): void {
  const fields = [...(from.closest("form, [role=dialog]")?.querySelectorAll<HTMLElement>(".field-input:not(:disabled), .stack-cell") ?? [])].filter((field) => field.checkVisibility())
  const next = fields[fields.indexOf(from) + 1]
  if (!next) return from.blur()
  enterField(next)
}

export function nextOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.defaultPrevented) return
  const { enterKeyHint } = event.currentTarget
  if ((enterKeyHint !== "next" && enterKeyHint !== "done") || !matchMedia("(pointer: coarse)").matches) return
  event.preventDefault()
  if (enterKeyHint === "done") event.currentTarget.blur()
  else toNextField(event.currentTarget)
}
