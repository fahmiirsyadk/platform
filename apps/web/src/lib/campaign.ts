import { campaigns, coupons, popularSlugs } from "@rent/catalog"
import type { Campaign, Coupon } from "@rent/domain"

export const inMenu = (): Campaign | undefined => campaigns.find((campaign) => campaign.inMenu)

export const inBar = (): Campaign | undefined => campaigns.find((campaign) => campaign.inBar)

export const couponsOf = ({ id }: Campaign): ReadonlyArray<Coupon> => coupons.filter(({ campaign }) => campaign === id)

export const placesOf = ({ destinations }: Campaign): ReadonlyArray<string> => (destinations.length > 0 ? destinations.slice(0, 8) : popularSlugs)

export const savingOf = (campaign: Campaign): number => Math.max(0, ...couponsOf(campaign).map(({ percent }) => percent))
