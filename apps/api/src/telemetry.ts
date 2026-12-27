import { Context, Layer } from "effect"
import { FetchHttpClient, HttpMiddleware, UrlParams } from "effect/http"
import { Otlp, OtlpSerialization } from "effect/observability"

export const healthPath = "/api/health"
export const versionPath = "/api/catalog/version"

const Private = Layer.merge(
  HttpMiddleware.layerTracerDisabledForUrls([healthPath, versionPath]),
  Layer.succeed(UrlParams.CurrentRedactedNames, [...Context.get(Context.empty(), UrlParams.CurrentRedactedNames), "search"]),
)

export const TelemetryLayer = Otlp.layerFromConfig().pipe(Layer.provide([OtlpSerialization.layerJson, FetchHttpClient.layer]), Layer.merge(Private))
