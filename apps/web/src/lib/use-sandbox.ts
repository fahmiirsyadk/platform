import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { sandboxAtom } from "./api"
import { useAtomValue } from "./atoms"

export const useSandbox = (): boolean | undefined => Option.getOrUndefined(AsyncResult.value(useAtomValue(sandboxAtom)))?.open
