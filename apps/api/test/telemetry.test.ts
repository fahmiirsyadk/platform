import { assert, it } from "@effect/vitest"
import { ConfigProvider, Layer } from "effect"
import { FetchHttpClient, HttpRouter } from "effect/http"
import { TestClock } from "effect/testing"
import { ApiRoutes, QuietRoutes } from "../src/http.ts"
import { TelemetryLayer } from "../src/telemetry.ts"
import { testServer } from "./server.ts"

const visit = async (env: Record<string, string>, paths: ReadonlyArray<readonly [string, string]>) => {
  const sent: Array<string> = []
  const collector: typeof globalThis.fetch = async (_url, init) => {
    sent.push(await new Response(init?.body as BodyInit).text())
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }
  const { handler, dispose } = HttpRouter.toWebHandler(
    Layer.mergeAll(ApiRoutes, QuietRoutes).pipe(
      Layer.provide(testServer.pipe(Layer.provide(TestClock.layer()))),
      Layer.provideMerge(TelemetryLayer),
      Layer.provide(Layer.mergeAll(ConfigProvider.layer(ConfigProvider.fromEnv({ env })), Layer.succeed(FetchHttpClient.Fetch, collector))),
    ),
  )
  const statuses: Array<number> = []
  for (const [method, path] of paths) {
    const body = method === "POST" ? { body: "{}", headers: { "content-type": "application/json", authorization: "Bearer sesi-rahasia", "svix-id": "msg_1", "svix-timestamp": "1", "svix-signature": "v1,tanda-rahasia" } } : {}
    statuses.push((await handler(new Request(`http://uji.test${path}`, { method, ...body }))).status)
  }
  await dispose()
  return { statuses, sent: sent.join("\n") }
}

const paths = [["GET", "/api/health"], ["GET", "/api/catalog/version"], ["GET", "/api/catalog"], ["POST", "/api/webhooks/sumopod"], ["GET", "/api/staff/orders?search=rani%40example.com"]] as const

it("jejaknya tidak memuat tanda tangan, sesi, atau yang dicari staf", async () => {
  const { statuses, sent } = await visit(
    { OTEL_EXPORTER_OTLP_ENDPOINT: "http://pemantau.test", OTEL_TRACES_EXPORTER: "otlp", OTEL_LOGS_EXPORTER: "otlp", OTEL_SERVICE_NAME: "reroute-api" },
    paths,
  )
  assert.deepStrictEqual(statuses, [200, 200, 200, 401, 403])
  assert.include(sent, "/api/catalog\"")
  assert.include(sent, "/api/webhooks/sumopod")
  for (const secret of ["tanda-rahasia", "sesi-rahasia", "rani", "/api/health", "/api/catalog/version"]) assert.notInclude(sent, secret)
})

it("tanpa alamat pemantau, tidak ada yang dikirim", async () => {
  const { statuses, sent } = await visit({}, paths)
  assert.deepStrictEqual(statuses, [200, 200, 200, 401, 403])
  assert.strictEqual(sent, "")
})
