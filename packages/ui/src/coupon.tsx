"use client"

import { FieldError, FieldLabel, Field as Root } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { CheckIcon, PlusIcon, XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useUiWords } from "./language.tsx"

const line = { strokeWidth: 2.5, absoluteStrokeWidth: true } as const

export interface CouponItem {
  readonly code: string
  readonly percent: number
  readonly saving: string
}

export interface CouponsProps {
  readonly applied: ReadonlyArray<CouponItem>
  readonly offer?: CouponItem | undefined
  readonly limit: number
  readonly onAdd: (code: string) => string | undefined
  readonly onRemove: (code: string) => void
}

export function Coupons({ applied, offer, limit, onAdd, onRemove }: CouponsProps) {
  const words = useUiWords()
  const [text, setText] = useState("")
  const [error, setError] = useState<string>()
  const [news, setNews] = useState("")
  const box = useRef<HTMLUListElement>(null)
  const typed = text.trim()
  const full = applied.length >= limit

  useEffect(() => {
    if (news !== "" && document.activeElement === document.body) box.current?.focus({ preventScroll: true })
  }, [news])

  const add = (code: string) => {
    const problem = onAdd(code)
    if (!problem) setNews(words.couponOn(code))
    return problem
  }
  const apply = () => {
    if (typed === "") return
    const problem = add(typed)
    setError(problem)
    if (!problem) setText("")
  }

  return (
    <div className="grid gap-2">
      <ul ref={box} tabIndex={-1} aria-label={words.coupon} className="coupons">
        {applied.map(({ code, saving }) => (
          <li key={code} className="coupon-row coupon-on">
            <CheckIcon aria-hidden="true" className="size-4.5" {...line} />
            <span className="coupon-code">{code}</span>
            <span className="tnum text-small font-medium">-{saving}</span>
            <button
              type="button"
              aria-label={words.couponRemove(code)}
              onClick={() => {
                onRemove(code)
                setNews(words.couponOff(code))
              }}
              className="coupon-off"
            >
              <XIcon aria-hidden="true" className="size-4.5" {...line} />
            </button>
          </li>
        ))}
        {full ? null : (
          <li className="coupon-row">
            <Root invalid={Boolean(error)} data-error={error ? "" : undefined} className="coupon-cell">
              <FieldLabel className="sr-only">{words.couponCode}</FieldLabel>
              <Input
                className="coupon-input"
                value={text}
                placeholder={applied.length > 0 ? words.couponMore : words.couponAsk}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={24}
                enterKeyHint="done"
                onChange={(event) => {
                  setText(event.currentTarget.value.toUpperCase())
                  setError(undefined)
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return
                  event.preventDefault()
                  apply()
                }}
              />
              {typed === "" ? null : (
                <button type="button" onClick={apply} aria-label={words.couponUseCode} className="coupon-apply control">
                  {words.couponUse}
                </button>
              )}
              {error ? (
                <FieldError match className="coupon-wrong">
                  {error}
                </FieldError>
              ) : null}
            </Root>
          </li>
        )}
        {full || !offer ? null : (
          <li className="coupon-row">
            <button type="button" aria-label={words.couponOffer(offer.code, offer.saving)} onClick={() => add(offer.code)} className="coupon-offer">
              <span className="coupon-percent control">{offer.percent}%</span>
              <span className="grid min-w-0">
                <span className="control leading-tight">{words.save(offer.saving)}</span>
                <span className="text-caption break-words">{offer.code}</span>
              </span>
              <span className="coupon-plus">
                <PlusIcon aria-hidden="true" className="size-4.5" {...line} />
              </span>
            </button>
          </li>
        )}
      </ul>
      {full ? <p className="text-caption">{words.couponLimit(limit)}</p> : null}
      <p role="status" className="sr-only">
        {news}
      </p>
    </div>
  )
}
