import { type Duration, Effect, Layer, Schedule } from "effect"
import { Fulfillment } from "./modules/fulfillment/index.ts"
import { Notifications } from "./modules/notification/index.ts"
import { Ordering } from "./modules/ordering/index.ts"
import { Rental } from "./modules/rental/index.ts"
import { type Job, Watch } from "./modules/watch/index.ts"

const every = (name: string, gap: Duration.Input, work: Effect.Effect<unknown>) =>
  work.pipe(
    Effect.catchCause((cause) => Effect.logError(`Pekerja ${name} gagal`, cause)),
    Effect.repeat(Schedule.spaced(gap)),
    Effect.forkScoped,
  )

const watched = (watch: Watch["Service"]) => (job: Job, gap: Duration.Input, work: Effect.Effect<unknown>) =>
  every(job, gap, work.pipe(Effect.tapCause(() => watch.ran(job, false)), Effect.tap(() => watch.ran(job, true))))

export const WorkersLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const ordering = yield* Ordering
    const fulfillment = yield* Fulfillment
    const rental = yield* Rental
    const messages = yield* Notifications
    const watch = yield* Watch
    const job = watched(watch)
    yield* job("kedaluwarsa", "1 minute", ordering.expireDue)
    yield* job("pencocokan uang", "5 minutes", ordering.reconcile)
    yield* job("eSIM", "5 seconds", fulfillment.issueDue)
    yield* job("pesan", "1 second", messages.dispatch)
    yield* job("harian", "10 minutes", rental.nightly)
    yield* every("pemantau", "1 minute", watch.check)
  }),
)
