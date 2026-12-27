"use client"

import { Resizable, ResizableHandle, ResizablePanel } from "@ui-sdk/react/resizable"
import { cn } from "cn"
import { Fragment, useId } from "react"
import { Shell, type Shared, wiring } from "./field-shell.tsx"

const fills = { brand: "bg-brand text-on-brand", sun: "bg-sun text-ink", ink: "bg-ink text-white", paper: "bg-white text-ink" } as const

export interface LayoutPart {
  readonly label: string
  readonly tone?: keyof typeof fills
  readonly min?: number
  readonly photo?: { readonly src: string; readonly focus: string; readonly contain?: boolean; readonly zoom?: number }
}

export interface LayoutFieldProps extends Shared {
  readonly value: string
  readonly parts: ReadonlyArray<LayoutPart>
  readonly ratio: number
  readonly onValueChange: (value: string) => void
}

const total = 3.5

export function sharesOf(value: string, count: number): ReadonlyArray<number> {
  const sizes = value.trim().split(/\s+/).map((part) => Number(/^(\d*\.?\d+)fr$/.exec(part)?.[1]))
  const all = sizes.length === count && sizes.every((size) => size > 0) ? sizes : Array.from({ length: count }, () => 1)
  const sum = all.reduce((a, b) => a + b, 0)
  return all.map((size) => size / sum)
}

const written = (percents: ReadonlyArray<number>) => percents.map((percent) => `${Number(((percent / 100) * total).toFixed(2))}fr`).join(" ")

export function LayoutField({ label, hint, error, full = true, value, parts, ratio, onValueChange }: LayoutFieldProps) {
  const id = useId()
  const layout = sharesOf(value, parts.length).map((share) => share * 100)
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <div {...wiring(id, { hint, error })} role="group" aria-label={label} style={{ aspectRatio: ratio }} className="w-full overflow-hidden rounded-lg border">
        <Resizable
          layout={layout}
          step={1}
          largeStep={5}
          onLayoutChange={(next, { reason }) => {
            if (reason !== "resize") onValueChange(written(next))
          }}
          className="flex size-full"
        >
          {parts.map(({ label: name, tone, min = 18, photo }, i) => (
            <Fragment key={name}>
              {i > 0 ? (
                <ResizableHandle
                  aria-label={`Batas ${parts[i - 1]?.label.toLowerCase()} dan ${name.toLowerCase()}`}
                  className="relative z-1 w-0 cursor-col-resize outline-none after:absolute after:top-1/2 after:left-1/2 after:h-12 after:w-3 after:-translate-1/2 after:rounded-full after:border-3 after:border-white after:bg-brand-deep after:shadow-md after:transition-[scale] after:duration-150 hover:after:scale-115 data-dragging:after:scale-115 focus-visible:after:outline-3 focus-visible:after:outline-ring"
                />
              ) : null}
              <ResizablePanel minSize={min} defaultSize={layout[i]!} className={cn("relative min-w-0 overflow-hidden", tone ? fills[tone] : "bg-muted")}>
                {photo?.src ? (
                  <img src={photo.src} alt="" draggable={false} style={{ objectPosition: photo.focus, scale: String(photo.zoom ?? 1) }} className={cn("absolute inset-0 size-full select-none", photo.contain ? "object-contain" : "object-cover")} />
                ) : (
                  <span className="grid size-full place-items-center px-2 text-center text-sm font-semibold">{name}</span>
                )}
              </ResizablePanel>
            </Fragment>
          ))}
        </Resizable>
      </div>
    </Shell>
  )
}
