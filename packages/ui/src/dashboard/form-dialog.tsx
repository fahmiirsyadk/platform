"use client"

import { cn } from "cn"
import { X } from "lucide-react"
import { type FormEventHandler, type ReactNode, type Ref, useId, useRef } from "react"
import { Button } from "./button.tsx"
import { Notice } from "./notice.tsx"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./vendor/ui/dialog.tsx"

export interface FormDialogProps {
  readonly title: string
  readonly note?: ReactNode
  readonly wide?: boolean
  readonly submit: string
  readonly danger?: boolean
  readonly disabled?: boolean
  readonly sending: boolean
  readonly message?: string | null
  readonly formRef?: Ref<HTMLFormElement>
  readonly onSubmit: FormEventHandler<HTMLFormElement>
  readonly onClose: () => void
  readonly children?: ReactNode
}

export function FormDialog({ title, note, wide = false, submit, danger = false, disabled = false, sending, message, formRef, onSubmit, onClose, children }: FormDialogProps) {
  const id = useId()
  const body = useRef<HTMLDivElement>(null)
  const start = () => (matchMedia("(pointer: fine)").matches ? body.current?.querySelector<HTMLElement>("input, textarea, [role=combobox], [aria-pressed=true]") : null) ?? body.current
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !sending) onClose()
      }}
    >
      <DialogContent showCloseButton={false} initialFocus={start} className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <DialogHeader className="shrink-0 flex-row items-start justify-between gap-4 border-b py-3 pr-3 pl-5">
          <div className="grid gap-1 py-2">
            <DialogTitle className="panel-title font-semibold">{title}</DialogTitle>
            {note ? <DialogDescription>{note}</DialogDescription> : null}
          </div>
          <DialogClose render={<Button tone="quiet" size="sm" className="w-10 shrink-0 px-0 md:w-9" />} aria-label="Tutup">
            <X aria-hidden />
          </DialogClose>
        </DialogHeader>
        <div ref={body} tabIndex={-1} className="min-h-0 overflow-y-auto overscroll-contain p-5 outline-none">
          <form id={id} ref={formRef} noValidate onSubmit={onSubmit} className="grid gap-5">
            {children}
            {message ? <Notice tone="error">{message}</Notice> : null}
          </form>
        </div>
        <DialogFooter className="m-0 shrink-0 px-5 py-3">
          <Button onClick={onClose} disabled={sending}>
            Batal
          </Button>
          <Button type="submit" form={id} tone={danger ? "danger" : "main"} disabled={sending || disabled}>
            {sending ? "Menyimpan" : submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
