"use client"

import { textLinkClass, toast } from "@rent/ui"
import { useTranslations } from "next-intl"
import { copyCode } from "@/lib/copy-code"

export const CopyButton = ({ value, label, done }: { readonly value: string; readonly label: string; readonly done: string }) => {
  const t = useTranslations("order.copy")
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyCode(value)) toast(done, { description: value })
        else toast(t("failed"), { description: value })
      }}
      className={textLinkClass("shrink-0")}
    >
      {label}
    </button>
  )
}
