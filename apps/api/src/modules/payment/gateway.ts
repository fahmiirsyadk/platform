import { GatewayUnavailable, type Language, type PaymentMethod, simulatedPayCode } from "@rent/domain"
import { Context, Effect, Layer, Ref } from "effect"

export interface NewPayment {
  readonly id: string
  readonly orderCode: string
  readonly amount: number
  readonly method: PaymentMethod
  readonly description: string
  readonly expiresAt: number
  readonly language: Language
}

export interface OpenedPayment {
  readonly transactionId: string
  readonly link: string | null
  readonly code: string | null
}

export interface PaymentStatus {
  readonly paid: boolean
  readonly method: string | null
}

export class PaymentGateway extends Context.Service<
  PaymentGateway,
  {
    readonly methods: ReadonlyArray<PaymentMethod>
    create(input: NewPayment): Effect.Effect<OpenedPayment, GatewayUnavailable>
    status(transactionId: string): Effect.Effect<PaymentStatus, GatewayUnavailable>
  }
>()("@rent/api/modules/payment/PaymentGateway") {}

export class SandboxPayments extends Context.Service<
  SandboxPayments,
  { settle(transactionId: string): Effect.Effect<void> }
>()("@rent/api/modules/payment/SandboxPayments") {}

const sandboxMethods: ReadonlyArray<PaymentMethod> = [
  "qris", "debit", "va/bca", "va/bni", "va/bri", "va/mandiri", "va/permata",
  "ewallet/gopay", "ewallet/shopeepay", "ewallet/dana", "outlet/alfamart",
]

export const ClosedGatewayLayer = Layer.succeed(
  PaymentGateway,
  PaymentGateway.of({
    methods: [],
    create: () => Effect.fail(new GatewayUnavailable()),
    status: () => Effect.fail(new GatewayUnavailable()),
  }),
)

export const SandboxGatewayLayer = Layer.effectContext(
  Effect.gen(function* () {
    const paid = yield* Ref.make<ReadonlySet<string>>(new Set())
    return Context.make(
      PaymentGateway,
      PaymentGateway.of({
        methods: sandboxMethods,
        create: ({ id }) => Effect.succeed({ transactionId: `simulasi-${id}`, link: null, code: simulatedPayCode }),
        status: (id) => Effect.map(Ref.get(paid), (set) => ({ paid: set.has(id), method: null })),
      }),
    ).pipe(
      Context.add(SandboxPayments, SandboxPayments.of({ settle: (id) => Ref.update(paid, (set) => new Set(set).add(id)) })),
    )
  }),
)
