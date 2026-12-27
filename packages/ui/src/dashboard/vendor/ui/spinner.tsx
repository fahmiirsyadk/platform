// @ts-nocheck Disalin oleh tools/reui.mjs dari shadcn/ui (MIT). Jangan disunting.
import { Loader2Icon } from "lucide-react"
import { cn } from "cn"


function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
