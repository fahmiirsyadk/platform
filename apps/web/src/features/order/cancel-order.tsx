"use client"

import type { Order } from "@rent/domain"
import { Alert, Button, Sheet, textLinkClass } from "@rent/ui"
import { Exit } from "effect"
import { useTranslations } from "next-intl"
import { useReducer } from "react"
import { useOpenAccount } from "@/features/account/open"
import { useLocal } from "@/i18n/local"
import { cancelOrderAtom, errorOf, forOrder } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"

type State =
  | { readonly phase: "closed" }
  | { readonly phase: "open"; readonly message?: string; readonly needSignIn?: boolean }
  | { readonly phase: "sending" }

type Action =
  | { readonly type: "open" }
  | { readonly type: "close" }
  | { readonly type: "send" }
  | { readonly type: "fail"; readonly message: string; readonly needSignIn?: boolean }

function reducer(_state: State, action: Action): State {
  switch (action.type) {
    case "open":
      return { phase: "open" }
    case "close":
      return { phase: "closed" }
    case "send":
      return { phase: "sending" }
    case "fail":
      return { phase: "open", message: action.message, ...(action.needSignIn ? { needSignIn: true } : {}) }
  }
}

export function CancelOrder({ order }: { readonly order: Order }) {
  const t = useTranslations("order.cancel")
  const { rupiah } = useLocal()
  const cancel = useSetAtom(cancelOrderAtom, { mode: "promiseExit" })
  const openAccount = useOpenAccount()
  const [state, dispatch] = useReducer(reducer, { phase: "closed" })
  const open = state.phase !== "closed"
  const sending = state.phase === "sending"

  const confirm = async () => {
    dispatch({ type: "send" })
    const exit = await cancel(forOrder(order.code))
    if (Exit.isSuccess(exit)) return dispatch({ type: "close" })
    const tag = errorOf(exit.cause)?._tag
    if (tag === "NotSignedIn") return dispatch({ type: "fail", message: t("signInFirst"), needSignIn: true })
    dispatch({ type: "fail", message: tag === "InvalidTransition" ? t("notAllowed") : t("failed") })
  }

  return (
    <>
      <div>
        <Button tone="white" onClick={() => dispatch({ type: "open" })}>
          {t("open")}
        </Button>
      </div>
      <Sheet
        open={open}
        onOpenChange={(next) => dispatch({ type: next ? "open" : "close" })}
        title={t("title")}
        description={order.quote.deposit > 0 ? t("refundDeposit", { amount: rupiah(order.quote.total) }) : t("refund", { amount: rupiah(order.quote.total) })}
        footer={
          <div className="flex flex-wrap gap-3">
            <Button tone="brand" size="lg" onClick={() => dispatch({ type: "close" })} disabled={sending}>
              {t("keep")}
            </Button>
            <Button tone="white" size="lg" onClick={confirm} disabled={sending}>
              {t("confirm")}
            </Button>
          </div>
        }
      >
        {state.phase === "open" && state.message ? (
          <Alert tone="error">
            <div className="grid justify-items-start gap-2">
              <span>{state.message}</span>
              {state.needSignIn ? (
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: "close" })
                    openAccount()
                  }}
                  className={textLinkClass()}
                >
                  {t("signIn")}
                </button>
              ) : null}
            </div>
          </Alert>
        ) : null}
      </Sheet>
    </>
  )
}
