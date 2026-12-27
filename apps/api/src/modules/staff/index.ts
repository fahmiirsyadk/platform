import type { DailyReport } from "@rent/api-contract"
import {
  type AuditAction,
  type AuditEntry,
  ContactInvalid,
  type FinanceRange,
  type InvalidTransition,
  type MessageNotFailed,
  type Order,
  type OrderNotFound,
  type RefundNotFound,
  type Staff,
  type StaffAction,
  type StaffRefund,
  type TeamChange,
  type TeamMember,
  TeamRefused,
  type UnitNotHome,
  addDays,
  readContact,
  todayInJakarta,
} from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, inTransaction } from "../../db/index.ts"
import { Fulfillment } from "../fulfillment/index.ts"
import { Notifications } from "../notification/index.ts"
import { OrderStore, Ordering } from "../ordering/index.ts"
import { Ledger } from "../payment/index.ts"
import { Rental } from "../rental/index.ts"

export class StaffDesk extends Context.Service<
  StaffDesk,
  {
    find(contact: string): Effect.Effect<Staff | null>
    act(staff: Staff, code: string, action: StaffAction): Effect.Effect<Order, OrderNotFound | InvalidTransition | UnitNotHome>
    refundSent(staff: Staff, id: string, proof: string): Effect.Effect<StaffRefund, RefundNotFound>
    log(staff: Staff, action: AuditAction, target: string, detail?: unknown): Effect.Effect<void>
    audit(range: FinanceRange): Effect.Effect<ReadonlyArray<AuditEntry>>
    readonly team: Effect.Effect<ReadonlyArray<TeamMember>>
    saveMember(staff: Staff, change: TeamChange): Effect.Effect<TeamMember, ContactInvalid | TeamRefused>
    removeMember(staff: Staff, contact: string): Effect.Effect<void, TeamRefused>
    resend(staff: Staff, id: string): Effect.Effect<void, MessageNotFailed>
    readonly report: Effect.Effect<DailyReport>
    firstAdmin(email: string): Effect.Effect<void>
  }
>()("@rent/api/modules/staff/StaffDesk") {
  static readonly layerNoDeps = Layer.effect(
    StaffDesk,
    Effect.gen(function* () {
      const sql = yield* Database
      const store = yield* OrderStore
      const ordering = yield* Ordering
      const fulfillment = yield* Fulfillment
      const rental = yield* Rental
      const ledger = yield* Ledger
      const messages = yield* Notifications

      const log = Effect.fnUntraced(function* (staff: Staff, action: AuditAction, target: string, detail?: unknown) {
        const at = new Date(yield* Clock.currentTimeMillis)
        yield* sql`insert into audit_log ${sql.insert({ staff: staff.contact, action, target, detail: detail === undefined ? null : sql.json(detail), at })}`
      }, Effect.orDie)

      const members = (contact?: string) =>
        Effect.map(
          Effect.orDie(sql<Staff & { readonly lastSignIn: Date | null }>`
            select s.contact, s.name, s.role, (select max(a.at) from audit_log a where a.staff = s.contact and a.action = 'sign_in') as last_sign_in
            from staff s ${contact === undefined ? sql`` : sql`where s.contact = ${contact}`}
            order by array_position(array['admin', 'operations', 'finance', 'content'], s.role), s.name, s.contact`),
          (rows) => rows.map((row): TeamMember => ({ ...row, lastSignIn: row.lastSignIn?.getTime() ?? null })),
        )

      const changing = Effect.fnUntraced(function* (contact: string, keepsAdmin: boolean) {
        const all = yield* Effect.orDie(sql<Staff>`select contact, name, role from staff for update`)
        const member = all.find((s) => s.contact === contact)
        if (!member) return yield* new TeamRefused({ reason: "missing" })
        if (member.role === "admin" && !keepsAdmin && all.filter((s) => s.role === "admin").length === 1) return yield* new TeamRefused({ reason: "last_admin" })
        return member
      })

      const run = Effect.fnUntraced(function* (by: string, code: string, action: StaffAction) {
        switch (action.action) {
          case "prepare":
            return yield* fulfillment.prepare(code, by)
          case "ship":
            return yield* fulfillment.ship(code, action.receipt, by)
          case "ready":
            return yield* fulfillment.ready(code, by)
          case "handover":
            return yield* fulfillment.handover(code, by)
          case "receive":
            return yield* rental.receive(code, by)
          case "reject_return":
            return yield* rental.rejectReturn(code, by)
          case "inspect":
            return yield* rental.inspect(code, action.charge, action.note, by)
          case "issue_esim":
            return yield* fulfillment.issue(code, by)
          case "cancel": {
            const order = yield* store.find(code)
            return order.plan.kind === "esim" ? yield* fulfillment.giveUpEsim(code, by, action.note) : yield* ordering.cancel(code, by, action.note)
          }
        }
      })

      return StaffDesk.of({
        log,

        find: Effect.fn("StaffDesk.find")(function* (contact: string) {
          const [row] = yield* sql<Staff>`select contact, name, role from staff where contact = ${contact}`
          return row ?? null
        }, Effect.orDie),

        act: Effect.fn("StaffDesk.act")(function* (staff: Staff, code: string, action: StaffAction) {
          const order = yield* run(staff.contact, code, action)
          yield* log(staff, action.action, code, action)
          return order
        }),

        refundSent: Effect.fn("StaffDesk.refundSent")(function* (staff: Staff, id: string, proof: string) {
          return yield* inTransaction(sql)(
            Effect.gen(function* () {
              const refund = yield* ledger.sent(id, staff.contact, proof)
              yield* messages.write({ template: "refund_sent", orderCode: refund.orderCode, key: id })
              yield* log(staff, "refund_sent", refund.orderCode, { id, proof, amount: refund.amount })
              return refund
            }),
          )
        }),

        report: Effect.gen(function* () {
          const date = todayInJakarta(yield* Clock.currentTimeMillis)
          const from = new Date(`${date}T00:00:00+07:00`)
          const [row] = yield* sql<Omit<DailyReport, "date">>`
            select
              (select count(*) from invoices where issued_at >= ${from})::int as paid_orders,
              (select coalesce(sum((body->>'charge')::int), 0) from invoices where issued_at >= ${from})::int
                - (select coalesce(sum(amount), 0) from credit_notes where issued_at >= ${from})::int as sales,
              (select count(*) from orders where status = 'paid' and kind <> 'esim')::int as to_prepare,
              (select count(*) from orders where status = 'return_in_transit')::int as to_receive,
              (select count(*) from orders where status in ('received', 'damaged_or_lost'))::int as to_inspect,
              (select count(*) from orders where status = 'overdue')::int as overdue,
              (select count(*) from refunds r join orders o on o.code = r.order_code where r.sent_at is null and o.refund_account is not null)::int as refunds_ready,
              (select count(*) from units where state = 'home')::int as units_home,
              (select count(*) from units where state <> 'lost')::int as units_total,
              (select count(*) from messages where state = 'failed')::int as messages_failed,
              (select count(*) from support_threads where state = 'waiting')::int as support_waiting`
          return row ? { date, ...row } : yield* Effect.die("laporan kosong")
        }).pipe(Effect.orDie, Effect.withSpan("StaffDesk.report")),

        audit: Effect.fn("StaffDesk.audit")(function* (range: FinanceRange) {
          const from = addDays(todayInJakarta(yield* Clock.currentTimeMillis), 1 - Number(range))
          const rows = yield* sql<Omit<AuditEntry, "at"> & { readonly at: Date }>`
            select a.id::text as id, a.at, a.staff, s.name, a.action, a.target, a.detail
            from audit_log a left join staff s on s.contact = a.staff
            where a.at >= ${new Date(`${from}T00:00:00+07:00`)} order by a.at desc, a.id desc limit 1000`
          return rows.map((row) => ({ ...row, at: row.at.getTime() }))
        }, Effect.orDie),

        team: members(),

        saveMember: Effect.fn("StaffDesk.saveMember")(function* (staff: Staff, { contact: written, name: typed, role, isNew }: TeamChange) {
          const contact = readContact(written)?.value
          if (!contact) return yield* new ContactInvalid()
          const name = typed.trim()
          return yield* inTransaction(sql)(
            Effect.gen(function* () {
              if (isNew) {
                const added = yield* Effect.orDie(sql`insert into staff (contact, name, role) values (${contact}, ${name}, ${role}) on conflict do nothing returning contact`)
                if (added.length === 0) return yield* new TeamRefused({ reason: "exists" })
                yield* log(staff, "add_staff", contact, { name, role })
              } else {
                const before = yield* changing(contact, role === "admin")
                yield* Effect.orDie(sql`update staff set name = ${name}, role = ${role} where contact = ${contact}`)
                yield* log(staff, "save_staff", contact, { name, role, before: before.role })
              }
              const [saved] = yield* members(contact)
              return saved ?? (yield* Effect.die("staf tidak tersimpan"))
            }),
          )
        }),

        removeMember: Effect.fn("StaffDesk.removeMember")(function* (staff: Staff, contact: string) {
          yield* inTransaction(sql)(
            Effect.gen(function* () {
              const { name, role } = yield* changing(contact, false)
              yield* Effect.orDie(sql`delete from staff where contact = ${contact}`)
              yield* log(staff, "remove_staff", contact, { name, role })
            }),
          )
        }),

        resend: Effect.fn("StaffDesk.resend")(function* (staff: Staff, id: string) {
          yield* inTransaction(sql)(Effect.flatMap(messages.resend(id), ({ orderCode, ...message }) => log(staff, "resend_message", orderCode, { id, ...message })))
        }),

        firstAdmin: Effect.fn("StaffDesk.firstAdmin")(function* (email: string) {
          const contact = readContact(email)?.value
          if (contact) yield* sql`insert into staff (contact, name, role) select ${contact}, 'Admin', 'admin' where not exists (select 1 from staff)`
        }, Effect.orDie),
      })
    }),
  )
}
