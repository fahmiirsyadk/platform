import { offerFor, startingPrice } from "@rent/catalog"

export const pricesFrom = (slug: string) => ({ wifi: startingPrice(slug, "wifi"), esim: startingPrice(slug, "esim"), sim: startingPrice(slug, "sim") })

export const offersFrom = (slug: string) => ({ wifi: offerFor(slug, "wifi")?.from, esim: offerFor(slug, "esim")?.from, sim: offerFor(slug, "sim")?.from })
