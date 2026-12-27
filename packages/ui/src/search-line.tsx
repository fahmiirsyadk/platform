import { SearchIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface SearchLineProps {
  readonly children: ReactNode
  readonly className?: string
}

export const SearchLine = ({ children, className }: SearchLineProps) => (
  <label className={cn("search-line", className)}>
    <SearchIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
    {children}
  </label>
)
