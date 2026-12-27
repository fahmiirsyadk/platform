import { cn } from "./cn.ts"

export type Tone = "brand" | "sun" | "ink" | "white" | "ghost"
export type Size = "sm" | "md" | "lg"

const sizes: Record<Size, string> = {
  sm: "min-h-11 px-4 text-small",
  md: "min-h-11 px-4.5 text-body sm:min-h-12 sm:px-5",
  lg: "min-h-12 px-6 text-body sm:min-h-14 sm:px-7",
}

export const keyClass = (tone: Tone = "ink", size: Size = "md", className?: string) =>
  cn("key", `key-${tone}`, sizes[size], className)
