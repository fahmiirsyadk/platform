import type { Account } from "@rent/domain"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { accountAtom, staffMeAtom } from "@/lib/api"
import { useAtomValue } from "@/lib/atoms"

export const useAccount = (): Account | null | undefined => {
  const result = useAtomValue(accountAtom)
  return AsyncResult.isFailure(result) ? null : Option.getOrUndefined(AsyncResult.value(result))
}

export { staffMeAtom }
