"use client"

import { Button as Primitive } from "@ui-sdk/react/button"
import type { ComponentProps } from "react"
import { BusyFace } from "./busy.tsx"
import { type Size, type Tone, keyClass } from "./key.ts"
import { useUiWords } from "./language.tsx"

export interface ButtonProps extends Omit<ComponentProps<typeof Primitive>, "className"> {
  readonly tone?: Tone
  readonly size?: Size
  readonly className?: string
  readonly busy?: string | boolean | undefined
}

export function Button({ tone, size, className, busy, disabled = false, children, ...props }: ButtonProps) {
  const words = useUiWords()
  const waiting = Boolean(busy)
  const text = typeof busy === "string" ? busy : words.wait
  return (
    <>
      <Primitive className={keyClass(tone, size, className)} disabled={disabled || waiting} focusableWhenDisabled={waiting} data-busy={waiting ? "" : undefined} {...props}>
        {waiting ? <BusyFace>{text}</BusyFace> : children}
      </Primitive>
      {busy === undefined ? null : (
        <span role="status" className="sr-only">
          {waiting ? text : ""}
        </span>
      )}
    </>
  )
}
