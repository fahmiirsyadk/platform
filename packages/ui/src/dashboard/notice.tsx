import { CircleAlert, Info, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { Alert, AlertDescription } from "./vendor/reui/alert.tsx"
import { Empty as Base, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "./vendor/ui/empty.tsx"

const looks = {
  info: { variant: "info", icon: Info, className: "bg-brand-tint" },
  warning: { variant: "warning", icon: TriangleAlert, className: "border-sun bg-sun-tint [&>svg]:text-ink" },
  error: { variant: "destructive", icon: CircleAlert, className: "bg-red-tint" },
} as const

export function Notice({ tone = "info", children }: { readonly tone?: keyof typeof looks; readonly children: ReactNode }) {
  const { variant, icon: Icon, className } = looks[tone]
  return (
    <Alert variant={variant} role={tone === "error" ? "alert" : undefined} className={className}>
      <Icon aria-hidden />
      <AlertDescription className="text-ink">{children}</AlertDescription>
    </Alert>
  )
}

export const Empty = ({ title, action, children }: { readonly title: string; readonly action?: ReactNode; readonly children?: ReactNode }) => (
  <Base>
    <EmptyHeader>
      <EmptyTitle className="panel-title font-semibold">{title}</EmptyTitle>
      {children ? <EmptyDescription>{children}</EmptyDescription> : null}
    </EmptyHeader>
    {action ? <EmptyContent>{action}</EmptyContent> : null}
  </Base>
)
