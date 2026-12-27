import { usePathname } from "@/i18n/navigation"
import { useAtom, useSetAtom } from "@/lib/atoms"
import { useGo } from "@/lib/use-go"
import { type Step, type Trip, stepAtom, tripAtom } from "./state"

const nextStep = ({ destination, product, start }: Trip): Step => (!destination ? "where" : product !== "esim" && !start ? "when" : "plan")

export function useStartTrip() {
  const [trip, setTrip] = useAtom(tripAtom)
  const open = useSetAtom(stepAtom)
  const { going, go } = useGo()
  const path = usePathname()
  const start = (change: Partial<Trip>, step?: Step) => {
    const next = { ...trip, planId: null, ...change }
    setTrip(next)
    open(step ?? nextStep(next))
    if (next.destination && path !== `/ke/${next.destination}`) go(`/ke/${next.destination}`)
    else if (next.destination || path === "/") document.getElementById("pesan")?.scrollIntoView({ block: "center" })
    else go("/")
  }
  return { start, going }
}
