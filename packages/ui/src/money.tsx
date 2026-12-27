export type UiLanguageCode = "id" | "en"

const formatsFor = (tag: string) => ({
  amount: new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }),
  long: new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  short: new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "UTC" }),
  day: new Intl.DateTimeFormat(tag, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }),
  month: new Intl.DateTimeFormat(tag, { month: "long", year: "numeric", timeZone: "UTC" }),
})

export const languageTag = { id: "id-ID", en: "en-GB" } as const

const formats = { id: formatsFor(languageTag.id), en: formatsFor(languageTag.en) }

export const rupiah = (amount: number, language: UiLanguageCode = "id"): string =>
  `${amount < 0 ? "-" : ""}Rp${formats[language].amount.format(Math.abs(amount))}`

export const formatDate = (iso: string, style: "long" | "short" | "day" = "long", language: UiLanguageCode = "id"): string =>
  formats[language][style].format(new Date(`${iso}T00:00:00Z`))

export const formatMonth = (month: Date, language: UiLanguageCode = "id"): string => formats[language].month.format(month)
