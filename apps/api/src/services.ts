import { CodeNotSent } from "@rent/domain"
import { Effect, Layer } from "effect"
import { config } from "./config.ts"
import { Accounts, CodeSender, SandboxInbox } from "./modules/account/index.ts"
import { Billing } from "./modules/billing/index.ts"
import { CatalogStore } from "./modules/catalog/index.ts"
import { Finance } from "./modules/finance/index.ts"
import { Fulfillment } from "./modules/fulfillment/index.ts"
import { Operations } from "./modules/operations/index.ts"
import { Inventory } from "./modules/inventory/index.ts"
import { Media } from "./modules/media/index.ts"
import { DirectMail, MessageOrders, Notifications, composeCode } from "./modules/notification/index.ts"
import { OrderStore, Ordering } from "./modules/ordering/index.ts"
import { Ledger } from "./modules/payment/index.ts"
import { Pricing } from "./modules/pricing/index.ts"
import { Rental } from "./modules/rental/index.ts"
import { StaffDesk } from "./modules/staff/index.ts"
import { Support } from "./modules/support/index.ts"
import { Watch } from "./modules/watch/index.ts"
import { OrderRateLimit } from "./rate-limit.ts"

const MessageOrdersLayer = Layer.effect(
  MessageOrders,
  Effect.map(OrderStore, (store) => MessageOrders.of({ find: (code) => Effect.catch(store.find(code), () => Effect.succeed(null)) })),
)

const CodeSenderLayer = Layer.effect(
  CodeSender,
  Effect.map(DirectMail, (mail) =>
    CodeSender.of({
      send: (contact, code, language) =>
        mail.send(contact.channel, composeCode(contact, code, language)).pipe(
          Effect.tapError(({ reason }) => Effect.logWarning(`Kode masuk belum terkirim: ${reason}`)),
          Effect.mapError(() => new CodeNotSent()),
        ),
    }),
  ),
)

export const ServicesLayer = StaffDesk.layerNoDeps.pipe(
  Layer.provideMerge(Layer.mergeAll(Rental.layerNoDeps, Fulfillment.layerNoDeps, Support.layerNoDeps)),
  Layer.provideMerge(Ordering.layerNoDeps),
  Layer.provideMerge(Layer.mergeAll(Notifications.layer({ publicUrl: config.publicUrl, cmsUrl: config.cmsUrl, staffEmail: config.staffEmail }), Accounts.layerNoDeps)),
  Layer.provideMerge(Layer.mergeAll(CodeSenderLayer, SandboxInbox.layer(config.sandbox), Watch.layer({ cmsUrl: config.cmsUrl, staffEmail: config.staffEmail }))),
  Layer.provideMerge(MessageOrdersLayer),
  Layer.provideMerge(Layer.mergeAll(OrderStore.layer, Ledger.layer, Billing.layer, Finance.layer, Operations.layer, Inventory.layer, Media.layer, Pricing.layerNoDeps)),
  Layer.provideMerge(CatalogStore.layer),
  Layer.merge(OrderRateLimit.layer({ limit: 10, windowMs: 15 * 60_000 })),
)
