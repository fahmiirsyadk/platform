import { RentApi } from "@rent/api-contract"
import { Cause } from "effect"
import { FetchHttpClient } from "effect/http"
import { Atom, AtomHttpApi } from "effect/reactivity"

export class Api extends AtomHttpApi.Service<Api>()("@rent/web/Api", {
  api: RentApi,
  httpClient: FetchHttpClient.layer,
  baseUrl: typeof window === "undefined" ? "http://127.0.0.1:4000" : window.location.origin,
}) {}

const orderKey = (code: string) => [`order:${code}`]

export const orderAtom = Atom.family((code: string) =>
  Api.query("orders", "get", { params: { code }, reactivityKeys: [...orderKey(code), "account"] }),
)

export const paymentMethodsAtom = Api.query("pricing", "methods", { timeToLive: "1 hour" })

export const createOrderAtom = Api.mutation("orders", "create")
export const confirmPaymentAtom = Api.mutation("orders", "confirmPayment")
export const submitReturnAtom = Api.mutation("orders", "submitReturn")
export const cancelOrderAtom = Api.mutation("orders", "cancel")
export const setRefundAccountAtom = Api.mutation("orders", "setRefundAccount")
const supportKey = (code: string) => [`support:${code}`]
export const supportAtom = Atom.family((code: string) => Api.query("orders", "support", { params: { code }, reactivityKeys: [...supportKey(code), "account"] }).pipe(Atom.withRefresh("1 minute")))
export const reportProblemAtom = Api.mutation("orders", "reportProblem")
export const forSupport = (code: string) => ({ params: { code }, reactivityKeys: supportKey(code) })
export const invoiceAtom = Atom.family((code: string) => Api.query("orders", "invoice", forOrder(code)))
export const sandboxAtom = Api.query("sandbox", "state", { timeToLive: "1 hour" })
export const sandboxPayAtom = Api.mutation("sandbox", "pay")
export const sandboxAdvanceAtom = Api.mutation("sandbox", "advance")
export const sandboxInboxAtom = Api.mutation("sandbox", "inbox")

export const errorOf = <E>(cause: Cause.Cause<E>): E | undefined => cause.reasons.find(Cause.isFailReason)?.error

const accountKey = ["account"]
export const accountAtom = Api.query("account", "me", { reactivityKeys: accountKey })
export const accountOrdersAtom = Api.query("account", "orders", { reactivityKeys: accountKey })
export const requestCodeAtom = Api.mutation("account", "requestCode")
export const signInAtom = Api.mutation("account", "signIn")
export const signOutAtom = Api.mutation("account", "signOut")
export const saveProfileAtom = Api.mutation("account", "saveProfile")

export const forAccount = { reactivityKeys: accountKey }
export const forOrder = (code: string) => ({ params: { code }, reactivityKeys: [...orderKey(code), ...accountKey] })
