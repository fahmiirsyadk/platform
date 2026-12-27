"use client"

import { CheckIcon, InfoIcon } from "lucide-react"
import { useUiWords } from "./language.tsx"

export interface FactListProps {
  readonly items: ReadonlyArray<{ readonly text: string; readonly ok: boolean }>
}

const groups = [
  { ok: true, title: "included", Icon: CheckIcon },
  { ok: false, title: "toKnow", Icon: InfoIcon },
] as const

export const FactList = ({ items }: FactListProps) => {
  const words = useUiWords()
  return (
    <div className="facts">
      {groups.map(({ ok, title, Icon }) => {
        const own = items.filter((item) => item.ok === ok)
        return own.length > 0 ? (
          <div key={title}>
            <p className="control text-small">{words[title]}</p>
            <ul className="mt-3 grid gap-2.5">
              {own.map(({ text }) => (
                <li key={text} className="flex gap-2.5 text-small">
                  <Icon aria-hidden="true" className={ok ? "mt-0.5 size-4.5 shrink-0 text-brand-ink" : "mt-0.5 size-4.5 shrink-0 text-ink-soft"} strokeWidth={2} absoluteStrokeWidth />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        ) : null
      })}
    </div>
  )
}
