"use client"

import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer"
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, SearchIcon, XIcon } from "lucide-react"
import { type CSSProperties, type RefObject, useEffect, useId, useRef, useState } from "react"
import { cn } from "./cn.ts"
import { Wrong } from "./field.tsx"
import { useUiWords } from "./language.tsx"
import { MascotMark } from "./mascot-mark.tsx"
import { useRising } from "./use-rising.ts"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

export interface StackLevel {
  readonly key: string
  readonly label: string
  readonly value: string
  readonly options: ReadonlyArray<string> | undefined
}

export interface StackFieldProps {
  readonly label: string
  readonly placeholder: string
  readonly levels: ReadonlyArray<StackLevel>
  readonly onPick: (key: string, value: string) => void
  readonly after?: RefObject<HTMLElement | null>
  readonly error?: string | undefined
}

interface LayerProps {
  readonly levels: ReadonlyArray<StackLevel>
  readonly index: number
  readonly at: number
  readonly inSheet: boolean
  readonly onMove: (to: number) => void
  readonly onChoose: (index: number, value: string) => void
  readonly focusAfter?: () => HTMLElement | null
}

const plain = (text: string) => text.toLowerCase().replaceAll(/[^a-z0-9 ]/g, "")

function Layer({ levels, index, at, inSheet, onMove, onChoose, focusAfter }: LayerProps) {
  const words = useUiWords()
  const level = levels[index]
  const open = useRising(index <= at)
  const [query, setQuery] = useState("")
  const list = useRef<HTMLUListElement>(null)
  const options = level?.options
  useEffect(() => {
    if (open && options) list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" })
  }, [open, options])
  if (!level) return null
  const wanted = plain(query)
  const found = options?.filter((option) => plain(option).includes(wanted))
  return (
    <Drawer
      driver="pointer"
      open={open}
      onOpenChange={(next, { reason }) => {
        if (!next) onMove(reason === "outside-press" ? -1 : index - 1)
      }}
    >
      {index === 0 && !inSheet ? <DrawerBackdrop className="stack-backdrop" /> : null}
      <DrawerContent initialFocus="content" {...(focusAfter ? { finalFocus: focusAfter } : {})} className="stack-layer tone-plain">
        <div className="stack-head">
          {index === 0 ? null : (
            <button type="button" aria-label={words.stepBack} onClick={() => onMove(index - 1)} className="stack-back">
              <ChevronLeftIcon aria-hidden="true" {...line} />
            </button>
          )}
          <div className="min-w-0 flex-1 px-2">
            <DrawerTitle className="stack-title">{level.label}</DrawerTitle>
            {index === 0 ? null : <p className="stack-trail">{levels.slice(0, index).map(({ value }) => value).toReversed().join(", ")}</p>}
          </div>
          <button type="button" aria-label={words.close} onClick={() => onMove(-1)} className="stack-back">
            <XIcon aria-hidden="true" {...line} />
          </button>
        </div>
        {options ? (
          <label className="stack-search">
            <SearchIcon aria-hidden="true" {...line} />
            <input type="search" enterKeyHint="search" autoComplete="off" aria-label={words.findIn(level.label)} placeholder={words.findIn(level.label)} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          </label>
        ) : null}
        <div className="stack-list">
          {found ? (
            <ul ref={list} aria-label={level.label}>
              {found.map((option) => (
                <li key={option}>
                  <button type="button" aria-pressed={option === level.value} onClick={() => onChoose(index, option)} className="picker-item">
                    <span className="min-w-0 flex-1">{option}</span>
                    {option === level.value ? <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-brand-ink" strokeWidth={2.5} absoluteStrokeWidth /> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="stack-wait">
              <MascotMark task="wait" />
              {words.wait}
            </p>
          )}
          <p role="status" className="picker-empty" data-empty={found?.length === 0 ? "" : undefined}>
            {found?.length === 0 ? words.tryAnother : null}
          </p>
        </div>
        {index + 1 < levels.length ? <Layer key={level.value} levels={levels} index={index + 1} at={at} inSheet={inSheet} onMove={onMove} onChoose={onChoose} /> : null}
      </DrawerContent>
    </Drawer>
  )
}

export function StackField({ label, placeholder, levels, onPick, after, error }: StackFieldProps) {
  const id = useId()
  const cell = useRef<HTMLButtonElement>(null)
  const done = useRef(false)
  const [at, setAt] = useState(-1)
  const [held, setHeld] = useState<{ readonly text: string; readonly height: number | undefined }>({ text: "", height: undefined })
  const missing = levels.findIndex(({ value }) => value === "")
  const chosen = levels.map(({ value }) => value).filter((value) => value !== "").toReversed().join(", ")
  const shown = at === -1 ? chosen : held.text
  const choose = (index: number, value: string) => {
    const level = levels[index]
    if (!level) return
    if (value !== level.value) onPick(level.key, value)
    if (index + 1 < levels.length) return setAt(index + 1)
    done.current = true
    setAt(-1)
  }
  return (
    <div data-error={error ? "" : undefined} className="field field-stack" style={held.height === undefined ? undefined : ({ "--stack-height": `${held.height}px` } as CSSProperties)}>
      <button
        ref={cell}
        type="button"
        name={levels[missing]?.key ?? levels[0]?.key}
        aria-haspopup="dialog"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-salah` : undefined}
        onClick={() => {
          done.current = false
          setHeld({ text: chosen, height: cell.current?.closest<HTMLElement>(".sheet[data-presentation=sheet]")?.offsetHeight })
          setAt(missing === -1 ? levels.length - 1 : missing)
        }}
        className="stack-cell"
      >
        <span className="field-main">
          <span className="field-label">{label}</span>
          <span className={cn("stack-value", shown === "" && "stack-hint")}>{shown === "" ? placeholder : shown}</span>
        </span>
        <ChevronDownIcon aria-hidden="true" {...line} />
      </button>
      {error ? <Wrong id={`${id}-salah`}>{error}</Wrong> : null}
      <Layer levels={levels} index={0} at={at} inSheet={held.height !== undefined} onMove={setAt} onChoose={choose} focusAfter={() => (done.current ? after?.current : null) ?? cell.current} />
    </div>
  )
}
