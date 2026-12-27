import { type Contact, type Trouble, readContact } from "@rent/domain"
import { Clock, Context, Effect, Layer, Option, Ref } from "effect"
import { Database } from "../../db/index.ts"
import { DirectMail, composeAlert } from "../notification/index.ts"

interface WatchOptions {
  readonly cmsUrl: string
  readonly staffEmail: string
}

const MINUTE = 60_000
const windowMs = 10 * MINUTE
const remindMs = 24 * 60 * MINUTE
const providerLimit = 3

const jobs = {
  kedaluwarsa: "Pesanan yang lewat waktu bayar belum ditutup.",
  "pencocokan uang": "Pembayaran yang kabarnya terlewat belum dicocokkan.",
  eSIM: "eSIM yang sudah dibayar belum terbit.",
  pesan: "Pesan ke pelanggan belum dikirim.",
  harian: "Status telat dan pengingat belum diperbarui.",
} as const
export type Job = keyof typeof jobs

interface Found extends Omit<Trouble, "since"> {
  readonly stage?: string
  readonly since?: number
}
interface Open {
  readonly trouble: Trouble
  readonly stage: string
  readonly toldAt: number | null
}
interface Failure {
  readonly at: number
  readonly status: number
  readonly where: string
}

const placeOf = (method: string, url: string): string => `${method} ${(url.split("?")[0] ?? "").split("/").slice(0, 3).join("/")}`

export class Watch extends Context.Service<
  Watch,
  {
    ran(job: Job, ok: boolean): Effect.Effect<void>
    failed(status: number, method: string, url: string): Effect.Effect<void>
    readonly check: Effect.Effect<void>
    readonly troubles: Effect.Effect<ReadonlyArray<Trouble>>
  }
>()("@rent/api/modules/watch/Watch") {
  static readonly layer = ({ cmsUrl, staffEmail }: WatchOptions) =>
    Layer.effect(
      Watch,
      Effect.gen(function* () {
        const sql = yield* Database
        const mail = yield* DirectMail
        const stuck = yield* Ref.make<ReadonlyMap<Job, number>>(new Map())
        const failures = yield* Ref.make<ReadonlyArray<Failure>>([])
        const open = yield* Ref.make<ReadonlyMap<string, Open>>(new Map())

        const messages = Effect.gen(function* () {
          const [row] = yield* sql<{ readonly failed: number; readonly retrying: number }>`
            select count(*) filter (where state = 'failed')::int as failed,
              count(*) filter (where (state = 'queued' and attempts >= 2) or (state = 'sending' and attempts >= 3))::int as retrying
            from messages`
          return row ?? { failed: 0, retrying: 0 }
        }).pipe(Effect.timeout("5 seconds"), Effect.option)

        const look = Effect.fnUntraced(function* (at: number) {
          const found: Array<Found> = []
          const counted = yield* messages
          if (Option.isNone(counted)) found.push({ id: "database", title: "Database tidak menjawab", note: "Platform dan CMS tidak bisa dipakai sampai pulih.", href: null })
          else if (counted.value.failed > 0) found.push({ id: "messages", stage: "failed", title: `${counted.value.failed} pesan gagal terkirim`, note: "Sudah dicoba 8 kali dan tidak dicoba lagi. Buka Pesan keluar, lalu tekan Kirim ulang.", href: "/pesan" })
          else if (counted.value.retrying > 0) found.push({ id: "messages", stage: "retrying", title: `${counted.value.retrying} pesan belum terkirim`, note: "Masih dicoba otomatis. Kalau banyak sekaligus, biasanya n8n sedang mati.", href: "/pesan" })

          for (const [job, since] of yield* Ref.get(stuck)) {
            if (at - since >= MINUTE) found.push({ id: `job:${job}`, title: `Pekerjaan "${job}" gagal terus`, note: jobs[job], href: null, since })
          }

          const recent = (yield* Ref.get(failures)).filter((f) => at - f.at < windowMs)
          const broken = recent.filter((f) => f.status !== 503)
          const away = recent.filter((f) => f.status === 503)
          const last = broken.at(-1)
          if (last) found.push({ id: "server", title: "Server menjawab error", note: `${broken.length} kali dalam 10 menit terakhir, terakhir di ${last.where}. Rinciannya ada di log API.`, href: null })
          if (away.length >= providerLimit) found.push({ id: "provider", title: "Penyedia luar tidak menjawab", note: `${away.length} kali dalam 10 menit terakhir. Pembayaran atau kode masuk mungkin tidak jalan.`, href: null })
          return found
        })

        const admins = sql<{ readonly contact: string }>`select contact from staff where role = 'admin'`.pipe(
          Effect.timeout("5 seconds"),
          Effect.map((rows) => rows.flatMap(({ contact }) => readContact(contact) ?? [])),
          Effect.orElseSucceed((): ReadonlyArray<Contact> => []),
          Effect.map((all): ReadonlyArray<Contact> => (all.length > 0 ? all : [{ channel: "email", value: staffEmail }])),
        )

        const tell = Effect.fnUntraced(function* (now: ReadonlyArray<Trouble>, over: ReadonlyArray<Trouble>) {
          const sent = yield* Effect.forEach(
            yield* admins,
            (to) => mail.send(to.channel, composeAlert(to, cmsUrl, now, over)).pipe(Effect.as(true), Effect.orElseSucceed(() => false)),
            { concurrency: 5 },
          )
          return sent.includes(true)
        })

        return Watch.of({
          ran: Effect.fnUntraced(function* (job, ok) {
            const at = yield* Clock.currentTimeMillis
            yield* Ref.update(stuck, (all) => (ok !== all.has(job) ? all : ok ? new Map([...all].filter(([name]) => name !== job)) : new Map(all).set(job, at)))
          }),

          failed: Effect.fnUntraced(function* (status, method, url) {
            const at = yield* Clock.currentTimeMillis
            yield* Ref.update(failures, (all) => [...all.filter((f) => at - f.at < windowMs), { at, status, where: placeOf(method, url) }].slice(-200))
          }),

          check: Effect.gen(function* () {
            const at = yield* Clock.currentTimeMillis
            const before = yield* Ref.get(open)
            const next = new Map(
              (yield* look(at)).map(({ id, title, note, href, stage = "", since }): [string, Open] => {
                const known = before.get(id)
                return [id, { trouble: { id, title, note, href, since: known?.trouble.since ?? since ?? at }, stage, toldAt: known?.stage === stage ? known.toldAt : null }]
              }),
            )
            yield* Ref.set(open, next)
            const due = [...next.values()].filter(({ toldAt }) => toldAt === null || at - toldAt >= remindMs).map(({ trouble }) => trouble)
            const over = [...before.values()].filter(({ trouble, toldAt }) => toldAt !== null && !next.has(trouble.id)).map(({ trouble }) => trouble)
            if (due.length === 0 && over.length === 0) return
            for (const { title, note } of due) yield* Effect.logError(`Gangguan: ${title}. ${note}`)
            if (yield* tell(due, over)) yield* Ref.update(open, (all) => new Map([...all].map(([id, one]) => [id, due.includes(one.trouble) ? { ...one, toldAt: at } : one])))
          }).pipe(Effect.withSpan("Watch.check")),

          troubles: Effect.map(Ref.get(open), (all) => [...all.values()].map(({ trouble }) => trouble)),
        })
      }),
    )
}
