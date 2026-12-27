"use client"

import { Skeleton } from "@rent/ui"
import dynamic from "next/dynamic"
import { useEffect } from "react"
import { useIdle } from "@/lib/use-idle"

const loadWhere = () => import("./where-panel").then((module) => module.WherePanel)
const loadWhen = () => import("./when-panel").then((module) => module.WhenPanel)

const Waiting = () => <Skeleton className="h-72 w-full" />

export const WherePanel = dynamic(loadWhere, { ssr: false, loading: Waiting })
export const WhenPanel = dynamic(loadWhen, { ssr: false, loading: Waiting })
export const WhoPanel = dynamic(() => import("./who-panel").then((module) => module.WhoPanel), { ssr: false, loading: Waiting })
export const PlanStep = dynamic(() => import("./plan-step").then((module) => module.PlanStep), { ssr: false, loading: Waiting })

export function usePanelsReady({ where }: { readonly where: boolean }) {
  const idle = useIdle()
  useEffect(() => {
    if (!idle) return
    void loadWhen()
    if (where) void loadWhere()
  }, [idle, where])
}
