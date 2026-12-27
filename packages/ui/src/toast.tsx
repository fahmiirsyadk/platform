"use client"

import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle, toast } from "@ui-sdk/react/toast"
import { CheckIcon } from "lucide-react"

export { toast }

export function Toaster() {
  return (
    <ToastRegion className="toaster">
      {() => (
        <Toast className="toast">
          <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-sun" strokeWidth={2.5} absoluteStrokeWidth />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <ToastTitle className="font-semibold" />
            <ToastDescription className="text-small text-white/85 empty:hidden" />
          </div>
          <ToastAction className="min-h-11 shrink-0 cursor-pointer px-2 font-semibold text-sun empty:hidden" />
        </Toast>
      )}
    </ToastRegion>
  )
}
