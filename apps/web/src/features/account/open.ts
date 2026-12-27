import { usePathname, useRouter } from "@/i18n/navigation"
import { useSetAtom } from "@/lib/atoms"
import { useCurrentAccount } from "./current"
import { accountOpenAtom } from "./state"

export function useOpenAccount(): () => void {
  const account = useCurrentAccount()
  const setOpen = useSetAtom(accountOpenAtom)
  const router = useRouter()
  const path = usePathname()
  return () => {
    if (account || path === "/pesan") setOpen(true)
    else router.push(path === "/" || path === "/masuk" ? "/masuk" : `/masuk?lanjut=${encodeURIComponent(path + window.location.search)}`)
  }
}
