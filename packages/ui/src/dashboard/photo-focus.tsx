"use client"

import { cn } from "cn"
import { type KeyboardEvent, type PointerEvent, useRef } from "react"

export interface PhotoFrame {
  readonly label: string
  readonly ratio: number
  readonly contain?: boolean
  readonly zoom?: number
}

export interface PhotoFocusProps {
  readonly src: string
  readonly label: string
  readonly value: string
  readonly frames: ReadonlyArray<PhotoFrame>
  readonly onValueChange: (focus: string) => void
}

export const middle = "50% 50%"
const area = 13_000
const steps: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

const within = (part: number) => Math.min(100, Math.max(0, Math.round(part)))

const pointOf = (focus: string): readonly [number, number] => {
  const [, x, y] = /^(\d{1,3})% (\d{1,3})%$/.exec(focus) ?? []
  return x && y ? [within(Number(x)), within(Number(y))] : [50, 50]
}

export function PhotoFocus({ src, label, value, frames, onValueChange }: PhotoFocusProps) {
  const handle = useRef<HTMLSpanElement>(null)
  const [x, y] = pointOf(value)
  const move = (left: number, top: number) => onValueChange(`${within(left)}% ${within(top)}%`)

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    move(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100)
  }

  const nudge = (event: KeyboardEvent) => {
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    const size = event.shiftKey ? 10 : 1
    move(x + step[0] * size, y + step[1] * size)
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-6 p-4 sm:flex-nowrap">
      <div
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          handle.current?.focus({ preventScroll: true })
          follow(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event)
        }}
        className="relative mx-auto shrink-0 cursor-grab touch-none select-none active:cursor-grabbing sm:mx-0"
      >
        <img src={src} alt="" draggable={false} className="block max-h-72 max-w-full rounded-md sm:max-w-76" />
        <span
          ref={handle}
          role="slider"
          tabIndex={0}
          aria-label={`Pusat ${label.toLowerCase()}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={x}
          aria-valuetext={`${x}% dari kiri, ${y}% dari atas`}
          onKeyDown={nudge}
          style={{ left: `${x}%`, top: `${y}%` }}
          className="absolute grid size-9 -translate-1/2 place-items-center rounded-full border-3 border-white bg-brand/45 shadow-md outline-none after:size-2 after:rounded-full after:bg-white focus-visible:ring-3 focus-visible:ring-ring"
        />
      </div>
      <ul className="flex min-w-0 flex-wrap items-end gap-4">
        {frames.map(({ label: place, ratio, contain = false, zoom = 1 }) => (
          <li key={place}>
            <div style={{ width: Math.round(Math.sqrt(area * ratio)), aspectRatio: ratio }} className="max-w-full overflow-hidden rounded-md bg-white">
              <img src={src} alt="" draggable={false} style={{ objectPosition: `${x}% ${y}%`, scale: String(zoom) }} className={cn("size-full", contain ? "object-contain" : "object-cover")} />
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">{place}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
