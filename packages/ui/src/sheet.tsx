"use client"

import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog"
import { XIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"
import { useUiWords } from "./language.tsx"
import { useRising } from "./use-rising.ts"

export interface SheetProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly title: string
  readonly description?: ReactNode
  readonly wide?: boolean
  readonly footer?: ReactNode
  readonly focus?: string
  readonly children: ReactNode
}

export function Sheet({ open, onOpenChange, title, description, wide = false, footer, focus, children }: SheetProps) {
  const words = useUiWords()
  const shown = useRising(open)
  return (
    <Dialog open={shown} onOpenChange={(next) => onOpenChange(next)} presentation="auto">
      <DialogBackdrop className="sheet-backdrop" />
      <DialogContent className={cn("sheet tone-plain", wide && "sheet-wide")} {...(focus ? { initialFocus: focus } : {})}>
        <div className="sheet-head">
          <DialogTitle className="min-w-0 self-center text-heading font-semibold">{title}</DialogTitle>
          <DialogClose className="key key-white size-11 shrink-0" aria-label={words.close}>
            <XIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
          </DialogClose>
        </div>
        <div className="sheet-body">
          {description ? <DialogDescription className="text-ink-soft">{description}</DialogDescription> : null}
          {children}
        </div>
        {footer ? <div className="sheet-foot">{footer}</div> : null}
      </DialogContent>
    </Dialog>
  )
}
