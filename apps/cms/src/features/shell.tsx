"use client"

import { Wordmark } from "@rent/art/brand"
import type { Staff } from "@rent/domain"
import {
  Button,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { reportAtom, signOutAtom, signedKey } from "@/lib/api"
import { useAtomValue, useSetAtom } from "@/lib/atoms"
import { roleLabel } from "@/lib/labels"
import { isCurrent, menuFor } from "./menu"

function Navigation({ staff }: { readonly staff: Staff }) {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()
  const report = Option.getOrUndefined(AsyncResult.value(useAtomValue(reportAtom)))
  return (
    <nav aria-label="Menu utama">
      {menuFor(staff.role).map((group) => (
        <SidebarGroup key={group.label ?? "semua"}>
          {group.label ? <SidebarGroupLabel>{group.label}</SidebarGroupLabel> : null}
          <SidebarMenu>
            {group.items.map(({ href, label, icon: Icon, waiting }) => {
              const current = isCurrent(href, pathname)
              const count = report && waiting ? waiting(report) : 0
              return (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    isActive={current}
                    className="min-h-11 px-3 md:min-h-10"
                    onClick={() => setOpenMobile(false)}
                    render={<Link href={href} aria-current={current ? "page" : undefined} />}
                  >
                    <Icon aria-hidden absoluteStrokeWidth strokeWidth={current ? 2 : 1.5} />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {count > 0 ? (
                    <SidebarMenuBadge className="top-1/2! -translate-y-1/2">
                      <span className="sr-only">Menunggu: </span>
                      {count}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </nav>
  )
}

export function Shell({ staff, children }: { readonly staff: Staff; readonly children: React.ReactNode }) {
  const router = useRouter()
  const signOut = useSetAtom(signOutAtom, { mode: "promiseExit" })
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="px-5 pt-6 pb-2">
          <Wordmark className="h-auto w-28 text-brand" />
        </SidebarHeader>
        <SidebarContent>
          <Navigation staff={staff} />
        </SidebarContent>
        <SidebarFooter className="gap-3 border-t border-line p-4">
          <p className="text-caption">
            <span className="block font-semibold">{staff.name}</span>
            <span className="text-ink-soft">{roleLabel[staff.role]}</span>
          </p>
          <Button
            onClick={async () => {
              const exit = await signOut(signedKey)
              if (Exit.isSuccess(exit)) router.replace("/masuk")
            }}
          >
            Keluar
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-white px-3 py-2 md:hidden">
          <SidebarTrigger className="size-11" />
          <Wordmark className="h-auto w-24 text-brand" />
        </div>
        <div className="mx-auto w-full max-w-7xl min-w-0 p-4 pb-16 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
