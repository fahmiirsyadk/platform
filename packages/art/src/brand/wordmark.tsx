import wordmark from "./lettering.json" with { type: "json" }

const { width, height, shapes } = wordmark

interface WordmarkProps {
  readonly className?: string
  readonly label?: string
}

export function Wordmark({ className = "", label = "Reroute" }: WordmarkProps) {
  return (
    <svg {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} viewBox={`-1 -4 ${width + 2} ${height + 8}`} className={className}>
      {shapes.map((d) => (
        <path key={d.slice(0, 24)} d={d} fill="currentColor" />
      ))}
    </svg>
  )
}
