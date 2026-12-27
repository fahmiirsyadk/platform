import { assert, layer } from "@effect/vitest"
import type { Staff, StaffRole } from "@rent/domain"
import { Effect, Exit } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Notifications } from "../src/modules/notification/index.ts"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { NOW } from "./sample.ts"
import { makeClient, order, testServer } from "./server.ts"
import { seat, send } from "./staff.ts"

const boss: Staff = { contact: "utama@reroute.test", name: "Utama", role: "admin" }
const change = (contact: string, role: StaffRole, isNew = false, name = "Contoh Staf") => ({ contact, name, role, isNew })

const onlyBoss = Effect.gen(function* () {
  yield* TestClock.setTime(NOW)
  const sql = yield* Database
  yield* sql`delete from staff`
  yield* sql`insert into staff ${sql.insert(boss)}`
  return yield* StaffDesk
}).pipe(Effect.orDie)

layer(testServer)("staf, catatan, dan pesan", (it) => {
  it.effect("menambah, mengubah, dan mencabut staf", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      const added = yield* desk.saveMember(boss, change(" 0812 3456 7890 ", "operations", true, " Budi "))
      assert.deepStrictEqual(added, { contact: "6281234567890", name: "Budi", role: "operations", lastSignIn: null })
      assert.strictEqual((yield* Effect.flip(desk.saveMember(boss, change("+62 812-3456-7890", "finance", true))))._tag, "TeamRefused")
      assert.strictEqual((yield* Effect.flip(desk.saveMember(boss, change("bukan alamat", "finance", true))))._tag, "ContactInvalid")

      assert.strictEqual((yield* desk.saveMember(boss, change("6281234567890", "finance", false, "Budi"))).role, "finance")
      assert.strictEqual((yield* desk.find("6281234567890"))?.role, "finance")
      yield* desk.removeMember(boss, "6281234567890")
      assert.isNull(yield* desk.find("6281234567890"))
      assert.deepInclude(yield* Effect.flip(desk.removeMember(boss, "6281234567890")), { _tag: "TeamRefused", reason: "missing" })
    }))

  it.effect("admin terakhir tidak bisa dicabut atau diturunkan, juga kalau dua admin saling mencabut bersamaan", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      assert.deepInclude(yield* Effect.flip(desk.removeMember(boss, boss.contact)), { reason: "last_admin" })
      assert.deepInclude(yield* Effect.flip(desk.saveMember(boss, change(boss.contact, "content"))), { reason: "last_admin" })
      yield* desk.saveMember(boss, change(boss.contact, "admin", false, "Utama Baru"))

      for (let round = 0; round < 5; round++) {
        yield* onlyBoss
        yield* desk.saveMember(boss, change("kedua@reroute.test", "admin", true))
        const results = yield* Effect.all(
          [Effect.exit(desk.removeMember(boss, "kedua@reroute.test")), Effect.exit(desk.saveMember(boss, change(boss.contact, "content")))],
          { concurrency: "unbounded" },
        )
        assert.strictEqual(results.filter((result) => result._tag === "Success").length, 1)
        assert.strictEqual((yield* desk.team).filter((member) => member.role === "admin").length, 1)
      }
    }))

  it.effect("yang dicabut langsung kehilangan akses di sesi yang masih terbuka", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      const token = yield* seat("operations")
      assert.strictEqual((yield* send("GET", "/staff/units", token)).status, 200)
      yield* desk.removeMember(boss, "operations@reroute.test")
      assert.strictEqual((yield* send("GET", "/staff/units", token)).status, 403)
    }))

  it.effect("catatan memuat yang mengubah, yang masuk, dan yang ditolak tidak ikut", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      const client = yield* makeClient
      const sql = yield* Database
      yield* sql`delete from audit_log`
      yield* TestClock.setTime(NOW - 10 * 24 * 60 * 60_000)
      yield* desk.log(boss, "set_unit", "S-001", { state: "repair" })
      yield* TestClock.setTime(NOW)
      yield* desk.saveMember(boss, change("sari@reroute.test", "finance", true, "Sari"))
      yield* Effect.flip(desk.saveMember(boss, change("sari@reroute.test", "finance", true, "Sari")))

      yield* TestClock.setTime(NOW + 60_000)
      yield* client.account.requestCode({ payload: { contact: "sari@reroute.test" } })
      const { code } = yield* client.sandbox.inbox({ payload: { contact: "sari@reroute.test" } })
      yield* client.account.signIn({ payload: { contact: "Sari@Reroute.test", code: code ?? "" } })

      const week = yield* desk.audit("7")
      assert.deepStrictEqual(week.map(({ action, target, name, at }) => ({ action, target, name, at })), [
        { action: "sign_in", target: "sari@reroute.test", name: "Sari", at: NOW + 60_000 },
        { action: "add_staff", target: "sari@reroute.test", name: "Utama", at: NOW },
      ])
      assert.deepStrictEqual(week[1]?.detail, { name: "Sari", role: "finance" })
      assert.deepStrictEqual((yield* desk.audit("30")).map((entry) => entry.action), ["sign_in", "add_staff", "set_unit"])
      assert.strictEqual((yield* desk.team).find((member) => member.name === "Sari")?.lastSignIn, NOW + 60_000)

      yield* desk.removeMember(boss, "sari@reroute.test")
      const [removed, signIn] = yield* desk.audit("7")
      assert.strictEqual(removed?.action, "remove_staff")
      assert.deepInclude(signIn, { action: "sign_in", staff: "sari@reroute.test", name: null })
    }))

  it.effect("pelanggan yang masuk tidak tercatat sebagai staf", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      const client = yield* makeClient
      const before = (yield* desk.audit("7")).length
      yield* client.account.requestCode({ payload: { contact: "pembeli@contoh.test" } })
      const { code } = yield* client.sandbox.inbox({ payload: { contact: "pembeli@contoh.test" } })
      yield* client.account.signIn({ payload: { contact: "pembeli@contoh.test", code: code ?? "" } })
      assert.lengthOf(yield* desk.audit("7"), before)
    }))

  it.effect("pesan yang gagal terlihat, dan dikirim ulang sekali", () =>
    Effect.gen(function* () {
      const desk = yield* onlyBoss
      const client = yield* makeClient
      const sql = yield* Database
      const notify = yield* Notifications
      yield* client.orders.create({ payload: order("pesan-gagal") })
      const [row] = yield* sql<{ readonly id: string }>`
        update messages set state = 'failed', attempts = 8, done_at = ${new Date(NOW)}::timestamptz where template = 'order_created' returning id`
      const id = row?.id ?? ""

      const board = yield* notify.board
      assert.strictEqual(board.failed, 1)
      assert.deepInclude(board.pending[0], { id, state: "failed", template: "order_created", channel: "email", attempts: 8 })
      assert.isAbove(board.scheduled, 0)
      assert.strictEqual((yield* desk.report).messagesFailed, 1)

      const twice = yield* Effect.all([1, 2].map(() => Effect.exit(desk.resend(boss, id))), { concurrency: "unbounded" })
      assert.strictEqual(twice.filter(Exit.isSuccess).length, 1)
      const [resent, ...others] = (yield* desk.audit("7")).filter((entry) => entry.action === "resend_message")
      assert.lengthOf(others, 0)
      assert.match(resent?.target ?? "", /^RR-/)
      assert.deepStrictEqual(resent?.detail, { id, template: "order_created", channel: "email" })
      assert.strictEqual((yield* notify.board).failed, 0)
      const before = yield* notify.board
      yield* sql`update messages set attempts = 1, send_after = ${new Date(NOW + 60_000)}::timestamptz where id = ${id}`
      assert.deepInclude(yield* notify.board, { waiting: before.waiting, scheduled: before.scheduled })
      yield* sql`update messages set send_after = ${new Date(NOW)}::timestamptz where id = ${id}`
      yield* notify.dispatch
      assert.isAbove((yield* notify.board).sent, 0)
      assert.strictEqual((yield* Effect.flip(desk.resend(boss, "bukan-uuid")))._tag, "MessageNotFailed")
    }))
})
