import type { CSSProperties, ReactNode } from "react"
import { cn } from "./cn.ts"

export interface RouteStop {
  readonly key: string
  readonly name: string
  readonly note?: string | undefined
  readonly late?: boolean | undefined
  readonly picture: ReactNode
}

export interface RouteLineProps {
  readonly label: string
  readonly stops: ReadonlyArray<RouteStop>
  readonly at: number
  readonly children: ReactNode
}

const bends = (count: number) => Array.from({ length: count - 1 }, (_, i) => ({ from: i * 100, side: i % 2 === 0 ? 2 : 58 }))

const wide = (count: number) => `M0 30${bends(count).map(({ from, side }) => `C${from + 33.3} ${side} ${from + 66.7} ${side} ${from + 100} 30`).join("")}`

const tall = (count: number) => `M30 0${bends(count).map(({ from, side }) => `C${side} ${from + 33.3} ${side} ${from + 66.7} 30 ${from + 100}`).join("")}`

const Road = ({ count, past = false }: { readonly count: number; readonly past?: boolean }) => {
  const length = (count - 1) * 100
  return (
    <>
      <svg viewBox={`0 0 ${length} 60`} preserveAspectRatio="none" aria-hidden="true" className={cn("trail-road trail-wide", past && "trail-past")}>
        <path d={wide(count)} vectorEffect="non-scaling-stroke" />
      </svg>
      <svg viewBox={`0 0 60 ${length}`} preserveAspectRatio="none" aria-hidden="true" className={cn("trail-road trail-tall", past && "trail-past")}>
        <path d={tall(count)} vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  )
}

export function RouteLine({ label, stops, at, children }: RouteLineProps) {
  const here = Math.floor(at)
  return (
    <div className="trail" style={{ "--stops": stops.length, "--goal": at } as CSSProperties}>
      <Road count={stops.length} />
      <Road count={stops.length} past />
      <ol aria-label={label} className="trail-stops">
        {stops.map(({ key, name, note, late, picture }, i) => (
          <li key={key} aria-current={i === here ? "step" : undefined} data-passed={i <= at || undefined} className="trail-stop">
            <span aria-hidden="true" className="trail-picture">
              {picture}
            </span>
            <span aria-hidden="true" className="trail-dot" />
            <span className="trail-name">{name}</span>
            {note ? <span className={cn("trail-note", late && "trail-late")}>{note}</span> : null}
          </li>
        ))}
      </ol>
      <span aria-hidden="true" className="trail-rider">
        {children}
      </span>
    </div>
  )
}
