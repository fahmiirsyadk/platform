import { type Staff, type SupportAnswer, type SupportBoard, SupportBusy, type SupportCase, SupportMoved, type SupportNote, type SupportReport, type SupportState, supportRules } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, inTransaction } from "../../db/index.ts"
import { Notifications } from "../notification/index.ts"

interface NoteRow {
  readonly id: string
  readonly orderCode: string
  readonly topic: SupportNote["topic"]
  readonly staff: string | null
  readonly by: string | null
  readonly text: string
  readonly at: Date
}

const noteOf = ({ id, topic, staff, text, at }: NoteRow): SupportNote => ({ id, from: staff === null ? "customer" : "staff", topic, text, at: at.getTime() })

export class Support extends Context.Service<
  Support,
  {
    thread(code: string): Effect.Effect<{ readonly state: SupportState | null; readonly notes: ReadonlyArray<SupportNote> }>
    report(code: string, report: SupportReport): Effect.Effect<void, SupportBusy>
    readonly board: Effect.Effect<SupportBoard>
    answer(staff: Staff, code: string, answer: SupportAnswer): Effect.Effect<void, SupportMoved>
    close(code: string, after: string): Effect.Effect<void, SupportMoved>
  }
>()("@rent/api/modules/support/Support") {
  static readonly layerNoDeps = Layer.effect(
    Support,
    Effect.gen(function* () {
      const sql = yield* Database
      const messages = yield* Notifications
      const now = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms))

      const add = Effect.fnUntraced(function* (orderCode: string, topic: SupportNote["topic"], staff: string | null, text: string, at: Date) {
        const id = crypto.randomUUID()
        yield* sql`insert into support_notes ${sql.insert({ id, orderCode, topic, staff, text, at })}`
        return id
      }, Effect.orDie)

      const upToDate = Effect.fnUntraced(function* (code: string, after: string) {
        const [thread] = yield* Effect.orDie(sql<{ readonly state: SupportState }>`select state from support_threads where order_code = ${code} for update`)
        const [last] = yield* Effect.orDie(sql<{ readonly id: string }>`select id from support_notes where order_code = ${code} order by seq desc limit 1`)
        if (!thread || last?.id !== after) return yield* new SupportMoved()
        return thread.state
      })

      const become = (code: string, state: SupportState, at: Date) => Effect.orDie(sql`update support_threads set state = ${state}, since = ${at} where order_code = ${code}`)

      return Support.of({
        thread: Effect.fn("Support.thread")(function* (code: string) {
          const [thread] = yield* sql<{ readonly state: SupportState }>`select state from support_threads where order_code = ${code}`
          if (!thread) return { state: null, notes: [] }
          const rows = yield* sql<NoteRow>`select id, order_code, topic, staff, null as by, text, at from support_notes where order_code = ${code} order by seq`
          return { state: thread.state, notes: rows.map(noteOf) }
        }, Effect.orDie),

        report: Effect.fn("Support.report")(function* (code: string, { topic, text: typed }: SupportReport) {
          const text = typed.trim()
          yield* inTransaction(sql)(
            Effect.gen(function* () {
              const at = yield* now
              const [fresh] = yield* Effect.orDie(sql`insert into support_threads (order_code, state, since) values (${code}, 'waiting', ${at}) on conflict do nothing returning order_code`)
              const [before] = fresh ? [] : yield* Effect.orDie(sql<{ readonly state: SupportState }>`select state from support_threads where order_code = ${code} for update`)
              const open = yield* Effect.orDie(sql<{ readonly topic: string; readonly text: string }>`
                select topic, text from support_notes where order_code = ${code}
                  and seq > coalesce((select max(seq) from support_notes where order_code = ${code} and staff is not null), 0)`)
              if (before?.state === "waiting") {
                if (open.some((note) => note.text === text && note.topic === topic)) return
                if (open.length >= supportRules.unanswered) return yield* new SupportBusy()
              }
              const id = yield* add(code, topic, null, text, at)
              if (before && before.state !== "waiting") yield* become(code, "waiting", at)
              if (before?.state !== "waiting") yield* messages.write({ template: "staff_support", orderCode: code, key: id })
            }),
          )
        }),

        answer: Effect.fn("Support.answer")(function* (staff: Staff, code: string, { text: typed, after }: SupportAnswer) {
          const text = typed.trim()
          yield* inTransaction(sql)(
            Effect.gen(function* () {
              const at = yield* now
              yield* upToDate(code, after)
              const id = yield* add(code, null, staff.contact, text, at)
              yield* become(code, "answered", at)
              yield* messages.write({ template: "support_answer", orderCode: code, key: id, quote: text })
            }),
          )
        }),

        close: Effect.fn("Support.close")(function* (code: string, after: string) {
          yield* inTransaction(sql)(
            Effect.gen(function* () {
              if ((yield* upToDate(code, after)) !== "waiting") return yield* new SupportMoved()
              yield* become(code, "closed", yield* now)
            }),
          )
        }),

        board: Effect.gen(function* () {
          const week = new Date((yield* Clock.currentTimeMillis) - 7 * 24 * 60 * 60_000)
          const [counts] = yield* sql<{ readonly waiting: number; readonly oldest: Date | null; readonly answered: number }>`
            select count(*) filter (where state = 'waiting')::int as waiting, min(since) filter (where state = 'waiting') as oldest,
              (select count(*) from support_notes where staff is not null and at >= ${week})::int as answered
            from support_threads`
          const threads = yield* sql<Omit<SupportCase, "since" | "notes"> & { readonly since: Date }>`
            select t.order_code, o.detail->'customer'->>'name' as customer, t.state, t.since
            from support_threads t join orders o on o.code = t.order_code
            order by t.state = 'waiting' desc, case when t.state = 'waiting' then t.since end, t.since desc limit 200`
          const rows =
            threads.length === 0
              ? []
              : yield* sql<NoteRow>`
                  select n.id, n.order_code, n.topic, n.staff, s.name as by, n.text, n.at
                  from support_notes n left join staff s on s.contact = n.staff
                  where ${sql.in("n.order_code", threads.map(({ orderCode }) => orderCode))} order by n.seq`
          const notes = Map.groupBy(rows, ({ orderCode }) => orderCode)
          return {
            waiting: counts?.waiting ?? 0,
            oldest: counts?.oldest?.getTime() ?? null,
            answered: counts?.answered ?? 0,
            cases: threads.map((thread) => ({ ...thread, since: thread.since.getTime(), notes: (notes.get(thread.orderCode) ?? []).map((row) => ({ ...noteOf(row), by: row.by })) })),
          }
        }).pipe(Effect.orDie, Effect.withSpan("Support.board")),
      })
    }),
  )
}
