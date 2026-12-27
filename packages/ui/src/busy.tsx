"use client"

import { type ReactNode, useId } from "react"
import { MascotMark } from "./mascot-mark.tsx"

const loop = { width: 38, height: 64, radius: 13, lean: 0.4 }

const curl = (() => {
  const steps = 20
  const middle = loop.height / 2
  const points = Array.from({ length: steps * 6 + 1 }, (_, at) => {
    const turn = (at / steps - 3) * 2 * Math.PI
    const y = middle + loop.radius * Math.cos(turn)
    const x = (loop.width * turn) / (2 * Math.PI) + loop.radius * Math.sin(turn) + (middle - y) * loop.lean
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  })
  return `M${points.join("L")}`
})()

export function Loops() {
  const id = useId()
  return (
    <svg aria-hidden="true" width="100%" height={loop.height} className="loops">
      <pattern id={id} width={loop.width} height={loop.height} patternUnits="userSpaceOnUse">
        <path d={curl} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

export interface BusyFaceProps {
  readonly children: ReactNode
}

export const BusyFace = ({ children }: BusyFaceProps) => (
  <>
    <span aria-hidden="true" className="busy-wave">
      <Loops />
    </span>
    <MascotMark task="wait" />
    <span className="busy-text">{children}</span>
  </>
)
