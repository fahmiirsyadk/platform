import { AccountGroup, SandboxGroup, StaffGroup } from "@rent/api-contract"
import { FetchHttpClient } from "effect/http"
import { HttpApi } from "effect/http-api"
import { Atom, AtomHttpApi } from "effect/reactivity"
import { Cause } from "effect"
import type { FinanceRange, OrderStatus } from "@rent/domain"

const CmsApi = HttpApi.make("rent-cms").add(AccountGroup).add(StaffGroup).add(SandboxGroup).prefix("/api")

export class Api extends AtomHttpApi.Service<Api>()("@rent/cms/Api", {
  api: CmsApi,
  httpClient: FetchHttpClient.layer,
  baseUrl: typeof window === "undefined" ? "http://127.0.0.1:4000" : window.location.origin,
}) {}

export const staffKey = { reactivityKeys: ["staff"] }
export const signedKey = { reactivityKeys: ["account", "staff"] }

export const accountAtom = Api.query("account", "me", { reactivityKeys: ["account"] })
export const requestCodeAtom = Api.mutation("account", "requestCode")
export const sandboxInboxAtom = Api.mutation("sandbox", "inbox")
export const signInAtom = Api.mutation("account", "signIn")
export const signOutAtom = Api.mutation("account", "signOut")

export const staffMeAtom = Api.query("staff", "me", staffKey)
export const reportAtom = Api.query("staff", "report", staffKey)
export const refundsAtom = Api.query("staff", "refunds", staffKey)
export const operationsAtom = Api.query("staff", "operations", staffKey)
export const financeAtom = Atom.family((range: FinanceRange) => Api.query("staff", "finance", { query: { range }, ...staffKey }))
export const invoicesAtom = Atom.family((range: FinanceRange) => Api.query("staff", "invoices", { query: { range }, ...staffKey }))
export const unitsAtom = Api.query("staff", "units", staffKey)
export const orderAtom = Atom.family((code: string) => Api.query("staff", "order", { params: { code }, ...staffKey }))

const ordersByKey = Atom.family((key: string) => Api.query("staff", "orders", { query: JSON.parse(key), ...staffKey }))

export const ordersAtom = (filter: { readonly status?: OrderStatus | undefined; readonly search?: string | undefined }) =>
  ordersByKey(JSON.stringify({ ...(filter.status ? { status: filter.status } : {}), ...(filter.search ? { search: filter.search } : {}) }))

export const actAtom = Api.mutation("staff", "act")
export const refundSentAtom = Api.mutation("staff", "refundSent")
export const addUnitAtom = Api.mutation("staff", "addUnit")
export const setUnitAtom = Api.mutation("staff", "setUnit")

export const supportAtom = Api.query("staff", "support", staffKey).pipe(Atom.withRefresh("1 minute"))
export const answerSupportAtom = Api.mutation("staff", "answerSupport")
export const closeSupportAtom = Api.mutation("staff", "closeSupport")

export const troublesAtom = Api.query("staff", "troubles", staffKey).pipe(Atom.withRefresh("1 minute"))
export const teamAtom = Api.query("staff", "team", staffKey)
export const saveMemberAtom = Api.mutation("staff", "saveMember")
export const removeMemberAtom = Api.mutation("staff", "removeMember")
export const auditAtom = Atom.family((range: FinanceRange) => Api.query("staff", "audit", { query: { range }, ...staffKey }))
export const messagesAtom = Api.query("staff", "messages", staffKey)
export const resendMessageAtom = Api.mutation("staff", "resendMessage")

export const catalogKey = { reactivityKeys: ["catalog"] }
export const catalogAtom = Api.query("staff", "catalog", catalogKey)
export const mediaKey = { reactivityKeys: ["media"] }
export const mediaAtom = Api.query("staff", "media", mediaKey)
export const addMediaAtom = Api.mutation("staff", "addMedia")
export const saveCatalogAtom = Api.mutation("staff", "saveCatalog")

export const errorOf = <E>(cause: Cause.Cause<E>): E | undefined => cause.reasons.find(Cause.isFailReason)?.error
