import type { ComponentProps, ElementType, ReactNode } from "react"
import { cn } from "./cn.ts"
import { Ribbon, type RibbonProps, type RibbonShape } from "./ribbon.tsx"

export interface InkedProps extends Omit<RibbonProps, "shape">, Omit<ComponentProps<"div">, "className" | "children"> {
  readonly as?: ElementType
  readonly shape?: RibbonShape
  readonly children?: ReactNode
}

export const Inked = ({ as: Tag = "div", tone, shape, run, className, children, ...rest }: InkedProps) => (
  <Tag className={cn("inked", `tone-${tone}`, tone !== "paper" && `field-${tone}`, className)} {...rest}>
    {shape && tone !== "paper" ? <Ribbon tone={tone} shape={shape} {...(run === undefined ? {} : { run })} /> : null}
    {children}
  </Tag>
)
