import { hasLocale } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { locale as pageLanguage } from "next/root-params"
import { messages } from "./messages"
import { routing } from "./routing"

export default getRequestConfig(async ({ locale: asked }) => {
  const wanted = asked ?? (await pageLanguage())
  const locale = hasLocale(routing.locales, wanted) ? wanted : routing.defaultLocale
  return { locale, messages: messages[locale], timeZone: "Asia/Jakarta" }
})
