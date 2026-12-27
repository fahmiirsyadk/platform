import type { ReactNode } from "react"
import { cn } from "./cn.ts"

const tones = {
  neutral: "bg-fog text-ink",
  active: "bg-brand-tint text-ink",
  brand: "bg-brand text-on-brand",
  sun: "bg-sun text-ink",
  alert: "bg-red-tint text-red-text",
} as const

export interface BadgeProps {
  readonly tone?: keyof typeof tones
  readonly children: ReactNode
  readonly className?: string
}

export const Badge = ({ tone = "neutral", children, className }: BadgeProps) => (
  <span className={cn("inline-flex min-h-7 items-center rounded-[7px] px-2.5 text-caption font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>
)

const stampTones = {
  sun: "price-stamp-sun",
  white: "price-stamp-white",
  brand: "price-stamp-brand",
} as const

export interface StampProps {
  readonly tone?: keyof typeof stampTones
  readonly children: ReactNode
  readonly className?: string
}

export const Stamp = ({ tone = "sun", children, className }: StampProps) => (
  <span className={cn("price-stamp", stampTones[tone], className)}>{children}</span>
)
