import { Button as Primitive } from "@ui-sdk/react/button"
import type { ComponentProps } from "react"
import { cn } from "./cn.ts"

type Tone = "brand" | "sun" | "ink" | "white" | "ghost"
type Size = "sm" | "md" | "lg"

const sizes: Record<Size, string> = {
  sm: "min-h-11 px-4 text-small",
  md: "min-h-12 px-5 text-body",
  lg: "min-h-14 px-7 text-body",
}

export const keyClass = (tone: Tone = "ink", size: Size = "md", className?: string) =>
  cn("key", `key-${tone}`, sizes[size], className)

export interface ButtonProps extends Omit<ComponentProps<typeof Primitive>, "className"> {
  readonly tone?: Tone
  readonly size?: Size
  readonly className?: string
}

export function Button({ tone, size, className, ...props }: ButtonProps) {
  return <Primitive className={keyClass(tone, size, className)} {...props} />
}
