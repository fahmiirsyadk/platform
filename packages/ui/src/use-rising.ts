"use client"

import { useEffect, useState } from "react"

export function useRising(open: boolean): boolean {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return open && mounted
}
