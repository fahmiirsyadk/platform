import { useId } from "react"
import { cn } from "./cn.ts"

const waves = [
  "M8 46C16 34 26 24 42 24S74 58 96 58S130 22 150 22S186 36 198 50",
  "M8 44C17 32 28 22 44 22S78 58 100 58S134 24 154 24S188 36 198 46",
  "M8 47C15 34 24 23 39 23S70 57 92 57S126 21 147 21S184 38 198 54",
] as const

export interface BrushWaveProps {
  readonly shape: 0 | 1 | 2
  readonly className?: string
}

export function BrushWave({ shape, className }: BrushWaveProps) {
  const id = useId()
  const wave = waves[shape]
  return (
    <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true" className={cn("brush-wave", className)}>
      <mask id={id} maskUnits="userSpaceOnUse" x="-30" y="-30" width="260" height="140">
        <path d={wave} pathLength={1} className="brush-wave-pull" />
      </mask>
      <g mask={`url(#${id})`}>
        <path d={wave} vectorEffect="non-scaling-stroke" className="brush-wave-line" />
      </g>
    </svg>
  )
}
