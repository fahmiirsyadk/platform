import { cn } from "cn"
import type { ComponentProps } from "react"
import { Button as Base } from "./vendor/ui/button.tsx"

const looks = { main: "default", plain: "outline", quiet: "ghost", danger: "destructive", link: "link" } as const
const sizes = { md: "h-11 px-4 md:h-10", sm: "h-10 px-3 md:h-9", inline: "h-auto border-0" } as const

export interface ButtonProps extends Omit<ComponentProps<typeof Base>, "variant" | "size" | "className"> {
  readonly tone?: keyof typeof looks
  readonly size?: keyof typeof sizes
  readonly className?: string
}

export const Button = ({ tone = "plain", size = "md", className, ...props }: ButtonProps) => (
  <Base variant={looks[tone]} className={cn("font-semibold", sizes[size], tone === "main" && "hover:bg-brand-hover", tone === "link" && "px-0 text-brand-ink md:px-0", className)} {...props} />
)
