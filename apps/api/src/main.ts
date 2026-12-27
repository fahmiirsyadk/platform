import "./env.ts"
import { createServer } from "node:http"
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { RentApi } from "@rent/api-contract"
import { Effect, Layer } from "effect"
import { FetchHttpClient, HttpRouter } from "effect/http"
import { HttpApiScalar } from "effect/http-api"
import { config } from "./config.ts"
import { databaseLayer } from "./db/index.ts"
import { ApiRoutes, QuietRoutes } from "./http.ts"
import { SandboxEsimLayer } from "./modules/fulfillment/index.ts"
import { mailpitDeliverer, mailpitDirect, n8nDeliverer, resendDirect } from "./modules/notification/deliverers.ts"
import { ClosedGatewayLayer, SandboxGatewayLayer, SandboxPayments, SumopodGatewayLayer } from "./modules/payment/index.ts"
import { StaffDesk } from "./modules/staff/index.ts"
import { ServicesLayer } from "./services.ts"
import { TelemetryLayer } from "./telemetry.ts"
import { WorkersLayer } from "./workers.ts"

const { sandbox, sumopod, n8n, mailpitUrl, mailFrom, resend, databaseUrl, host, port, publicUrl, staffEmail } = config

const NoSimulation = Layer.succeed(SandboxPayments, SandboxPayments.of({ settle: () => Effect.void }))
const SecretReminder = Layer.effectDiscard(sumopod.webhookSecret === "" ? Effect.logWarning("SUMOPOD_WEBHOOK_SECRET kosong: pembayaran lewat SumoPod tidak akan pernah tercatat lunas.") : Effect.void)

const KeyReminder = Layer.effectDiscard(Effect.logWarning("SUMOPOD_API_KEY kosong dan simulasinya mati: platform belum bisa menerima pembayaran."))

const Gateway =
  sumopod.key !== ""
    ? Layer.mergeAll(SumopodGatewayLayer({ ...sumopod, publicUrl }), NoSimulation, SecretReminder)
    : sandbox
      ? SandboxGatewayLayer
      : Layer.mergeAll(ClosedGatewayLayer, NoSimulation, KeyReminder)
const Messages = (n8n.url === "" ? mailpitDeliverer(mailpitUrl, mailFrom) : n8nDeliverer(n8n)).pipe(Layer.provide(FetchHttpClient.layer))
const Direct = (resend.key === "" ? mailpitDirect(mailpitUrl, mailFrom) : resendDirect({ ...resend, from: mailFrom })).pipe(Layer.provide(FetchHttpClient.layer))

const Services = ServicesLayer.pipe(
  Layer.provideMerge(Layer.mergeAll(Gateway, Messages, Direct, SandboxEsimLayer)),
  Layer.provideMerge(databaseLayer(databaseUrl)),
)

const FirstAdmin = Layer.effectDiscard(Effect.flatMap(StaffDesk, (desk) => desk.firstAdmin(staffEmail)))
const Docs = HttpApiScalar.layer(RentApi, { path: "/docs" })

HttpRouter.serve(Layer.mergeAll(ApiRoutes, QuietRoutes, Docs)).pipe(
  Layer.merge(WorkersLayer),
  Layer.merge(FirstAdmin),
  Layer.provide(Services),
  Layer.provide(NodeHttpServer.layer(createServer, { port, host })),
  Layer.provide(TelemetryLayer),
  Layer.launch,
  NodeRuntime.runMain,
)
