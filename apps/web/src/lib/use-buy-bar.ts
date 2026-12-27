import { useEffect, useRef, useState } from "react"

export function useBuyBar(from: string, active = true) {
  const button = useRef<HTMLButtonElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const start = document.getElementById(from)
    const footer = document.querySelector("footer")
    const target = button.current
    if (!active || !start || !target) return setShown(false)
    const measure = () => {
      const { top, bottom } = target.getBoundingClientRect()
      const seen = top < innerHeight - 24 && bottom > 72
      const past = start.getBoundingClientRect().top < innerHeight / 2
      const ended = footer !== null && footer.getBoundingClientRect().top < innerHeight
      setShown(past && !seen && !ended)
    }
    measure()
    addEventListener("scroll", measure, { passive: true })
    addEventListener("resize", measure)
    return () => {
      removeEventListener("scroll", measure)
      removeEventListener("resize", measure)
    }
  }, [active, from])
  return { button, shown }
}
