import { useEffect, useState } from "react"

export function useIdle(): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let cancel = () => {}
    const wait = () => {
      if (!("requestIdleCallback" in window)) {
        const timer = setTimeout(() => setIdle(true), 500)
        cancel = () => clearTimeout(timer)
        return
      }
      const task = requestIdleCallback(() => setIdle(true), { timeout: 3000 })
      cancel = () => cancelIdleCallback(task)
    }
    if (document.readyState === "complete") wait()
    else addEventListener("load", wait, { once: true })
    return () => {
      removeEventListener("load", wait)
      cancel()
    }
  }, [])
  return idle
}
