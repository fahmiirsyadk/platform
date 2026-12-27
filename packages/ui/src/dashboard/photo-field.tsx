"use client"

import { cn } from "cn"
import { ImagePlus, Images, Trash2 } from "lucide-react"
import { type DragEvent, useId, useRef, useState } from "react"
import { Button } from "./button.tsx"
import { Shell, type Shared, wiring } from "./field-shell.tsx"
import { type PhotoFrame, PhotoFocus, middle } from "./photo-focus.tsx"
import { Popover, PopoverContent, PopoverTrigger } from "./vendor/ui/popover.tsx"

export type Uploaded = { readonly src: string } | { readonly problem: string }

export interface PhotoFieldProps extends Shared {
  readonly value: string
  readonly options: ReadonlyArray<string>
  readonly optional?: boolean
  readonly frames?: ReadonlyArray<PhotoFrame>
  readonly focus?: string | undefined
  readonly onFocusChange?: ((focus: string) => void) | undefined
  readonly onUpload: (file: File) => Promise<Uploaded>
  readonly onValueChange: (src: string) => void
}

const fileName = (src: string) => src.split("/").pop() ?? src

const none: ReadonlyArray<PhotoFrame> = []

export function PhotoField({ label, hint, error, full = false, value, options, optional = false, frames = none, focus, onFocusChange, onUpload, onValueChange }: PhotoFieldProps) {
  const id = useId()
  const picker = useRef<HTMLInputElement>(null)
  const [sending, setSending] = useState(false)
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [choosing, setChoosing] = useState(false)
  const wrong = problem ?? error

  const choose = (src: string) => {
    setProblem(undefined)
    setChoosing(false)
    onValueChange(src)
  }

  const take = async (file: File | undefined) => {
    if (!file || sending) return
    setSending(true)
    setProblem(undefined)
    const sent = await onUpload(file)
    setSending(false)
    if ("src" in sent) choose(sent.src)
    else setProblem(sent.problem)
  }

  const drop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    void take(event.dataTransfer.files[0])
  }

  return (
    <Shell id={id} label={label} hint={sending ? "Mengunggah" : hint} error={wrong} full={full}>
      <div
        data-over={over || undefined}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn("grid min-h-32 place-items-center overflow-hidden rounded-lg border bg-muted transition-[border-color,background-color] duration-150 data-over:border-brand-ink data-over:bg-brand-tint", !value && "border-dashed", sending && "opacity-60")}
      >
        {value === "" ? (
          <p className="px-4 text-center text-sm text-muted-foreground">Seret foto ke sini</p>
        ) : onFocusChange ? (
          <PhotoFocus src={value} label={label} value={focus || middle} frames={frames} onValueChange={onFocusChange} />
        ) : (
          <img src={value} alt="" className="block max-h-52 max-w-full" />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={picker} type="file" accept="image/*" hidden onChange={(event) => { void take(event.currentTarget.files?.[0]); event.currentTarget.value = "" }} />
        <Button size="sm" {...wiring(id, { hint, error: wrong })} disabled={sending} onClick={() => picker.current?.click()}>
          <ImagePlus aria-hidden />
          {sending ? "Mengunggah" : value ? "Ganti foto" : "Unggah foto"}
        </Button>
        {options.length > 0 ? (
          <Popover open={choosing} onOpenChange={(next) => setChoosing(next)}>
            <PopoverTrigger render={<Button size="sm" tone="quiet" />} aria-label={`${label}, pilih yang ada`}>
              <Images aria-hidden />
              Pilih yang ada
            </PopoverTrigger>
            <PopoverContent align="start" className="w-88 max-w-[calc(100vw-2rem)]">
              <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto overscroll-contain p-0.5">
                {options.map((src) => (
                  <li key={src}>
                    <button
                      type="button"
                      aria-pressed={src === value}
                      aria-label={fileName(src)}
                      onClick={() => choose(src)}
                      className="block aspect-4/3 w-full cursor-pointer overflow-hidden rounded-md bg-muted outline-offset-1 outline-brand-ink hover:outline-2 focus-visible:outline-2 aria-pressed:outline-3"
                    >
                      <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        ) : null}
        {optional && value ? (
          <Button size="sm" tone="quiet" aria-label={`Hapus ${label.toLowerCase()}`} onClick={() => choose("")}>
            <Trash2 aria-hidden />
            Hapus
          </Button>
        ) : null}
      </div>
    </Shell>
  )
}
