"use client"

import { Notice } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { troublesAtom } from "@/lib/api"
import { useAtomValue } from "@/lib/atoms"
import { formatClock } from "@/lib/labels"

export function Troubles() {
  const troubles = Option.getOrElse(AsyncResult.value(useAtomValue(troublesAtom)), () => [])
  return troubles.map(({ id, title, note, href, since }) => (
    <Notice key={id} tone="error">
      <span className="block font-semibold">{title}</span>
      {note} Sejak {formatClock(since)}.
      {href ? (
        <Link href={href} className="mt-2 block w-fit font-semibold text-brand-ink underline underline-offset-4">
          Buka
        </Link>
      ) : null}
    </Notice>
  ))
}
