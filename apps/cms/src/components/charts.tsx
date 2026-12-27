"use client"

import { Skeleton } from "@rent/ui/dashboard"
import dynamic from "next/dynamic"

const load = () => import("@rent/ui/dashboard/charts")
const Waiting = () => <Skeleton className="h-64 w-full" />

export const DailyBars = dynamic(() => load().then((charts) => charts.DailyBars), { ssr: false, loading: Waiting })
export const PairBars = dynamic(() => load().then((charts) => charts.PairBars), { ssr: false, loading: Waiting })
