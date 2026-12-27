"use client"

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { useUiWords } from "./language.tsx"

export interface RailProps {
  readonly label: string
  readonly heading: ReactNode
  readonly children: ReactNode
  readonly className?: string
}

export function Rail({ label, heading, children, className }: RailProps) {
  const words = useUiWords()
  const track = useRef<HTMLUListElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })

  useEffect(() => {
    const element = track.current
    if (!element) return
    const read = () => setEdge({ start: element.scrollLeft < 8, end: element.scrollLeft > element.scrollWidth - element.clientWidth - 8 })
    read()
    element.addEventListener("scroll", read, { passive: true })
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => {
      element.removeEventListener("scroll", read)
      observer.disconnect()
    }
  }, [])

  const move = (direction: 1 | -1) => {
    const element = track.current
    const card = element?.querySelector<HTMLElement>(":scope > li")
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    if (element && card) element.scrollBy({ left: direction * (card.offsetWidth + 20) * 2, behavior: calm ? "instant" : "smooth" })
  }

  return (
    <div className={className}>
      <div className="shell flex items-end justify-between gap-6">
        {heading}
        <div className="flex gap-2 max-md:hidden">
          {([[-1, words.back, edge.start, ArrowLeftIcon], [1, words.forward, edge.end, ArrowRightIcon]] as const).map(([direction, name, off, Icon]) => (
            <button key={name} type="button" aria-label={name} disabled={off} {...(off ? { "data-disabled": "" } : {})} onClick={() => move(direction)} className="key key-white size-12">
              <Icon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
            </button>
          ))}
        </div>
      </div>
      <ul ref={track} aria-label={label} className="rail">
        {children}
      </ul>
    </div>
  )
}
