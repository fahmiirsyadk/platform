"use client"

import { BusyFace, type ButtonProps, keyClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useLinkStatus } from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { Link } from "@/i18n/navigation"
import { useLate } from "@/lib/use-late"

function Face({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("chrome")
  const { pending } = useLinkStatus()
  return useLate(pending) ? <BusyFace>{t("opening")}</BusyFace> : children
}

interface KeyLinkProps extends ComponentProps<typeof Link>, Pick<ButtonProps, "tone" | "size"> {}

export const KeyLink = ({ tone, size, className, children, ...link }: KeyLinkProps) => (
  <Link className={keyClass(tone, size, className)} {...link}>
    <Face>{children}</Face>
  </Link>
)
