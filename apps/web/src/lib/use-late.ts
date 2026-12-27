import { useEffect, useState } from "react"

export function useLate(on: boolean, wait = 120): boolean {
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!on) return
    const timer = setTimeout(() => setLate(true), wait)
    return () => {
      clearTimeout(timer)
      setLate(false)
    }
  }, [on, wait])
  return on && late
}
