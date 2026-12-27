import type { Banner, Campaign, ProductCard, ProductKind, Question } from "@rent/domain"
import { onCatalog } from "./state.ts"

export let banners: ReadonlyArray<Banner> = []

export let productCards: ReadonlyArray<ProductCard> = []

export let campaigns: ReadonlyArray<Campaign> = []

let questions: ReadonlyArray<Question> = []

onCatalog((data) => {
  const counted = (text: string) => text.replaceAll("{destinasi}", String(data.destinations.length))
  banners = data.banners.map((banner) => ({ ...banner, text: counted(banner.text), ...(banner.en?.text ? { en: { ...banner.en, text: counted(banner.en.text) } } : {}) }))
  questions = data.questions
  productCards = data.products
  campaigns = data.campaigns
})

export const questionsAbout = (kind: ProductKind): ReadonlyArray<Question> => questions.filter((q) => q.topics.includes(kind))

export const homeQuestions = (): ReadonlyArray<Question> => questions.filter((q) => q.home)
