"use client"

import { RegistryProvider } from "@effect/atom-react"
import { Toaster } from "@rent/ui"
import { MotionConfig } from "motion/react"
import type { ReactNode } from "react"
import { SpinOnIntent } from "@/components/product-object"

export function Providers({ children }: { readonly children: ReactNode }) {
  return (
    <RegistryProvider>
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster />
        <SpinOnIntent />
      </MotionConfig>
    </RegistryProvider>
  )
}
