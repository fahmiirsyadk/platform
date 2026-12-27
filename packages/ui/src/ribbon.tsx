import { useId } from "react"
import { cn } from "./cn.ts"
import lines from "./ribbon-lines.json" with { type: "json" }

export type RibbonTone = "brand" | "sun" | "ink" | "paper"
export type RibbonShape = keyof typeof lines

export interface RibbonProps {
  readonly tone: RibbonTone
  readonly shape: RibbonShape
  readonly run?: "gulir" | "diam" | number
  readonly className?: string
}

export function Ribbon({ tone, shape, run = "gulir", className }: RibbonProps) {
  const id = useId()
  const { box, reach, line } = lines[shape]
  const [w = 0, h = 0] = box
  const mode = run === "gulir" || run === "diam" ? run : run === 0 ? "tulis" : "ulang"
  return (
    <span aria-hidden="true" data-run={mode} className={cn("ribbon", `ribbon-${tone}`, className)}>
      <svg key={run} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
        {mode === "diam" ? (
          <use href={`/garis/${shape}.svg#g`} fill="var(--stroke)" />
        ) : (
          <>
            <mask id={id} maskUnits="userSpaceOnUse" x={-w * 0.1} y={-h * 0.1} width={w * 1.2} height={h * 1.2}>
              <path className="ribbon-pen" d={line} pathLength={1} fill="none" stroke="#fff" strokeWidth={reach} strokeLinejoin="round" />
            </mask>
            <use href={`/garis/${shape}.svg#g`} fill="var(--stroke)" mask={`url(#${id})`} />
          </>
        )}
      </svg>
    </span>
  )
}
