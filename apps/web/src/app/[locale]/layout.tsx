import "../globals.css"
import { destinations } from "@rent/catalog"
import type { Metadata, Viewport } from "next"
import { hasLocale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import Script from "next/script"
import { messages } from "@/i18n/messages"
import { routing } from "@/i18n/routing"
import { Speech } from "@/i18n/speech"
import { loadCatalog } from "@/lib/catalog"
import { fonts } from "../fonts"
import { Providers } from "./providers"

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }))

export async function generateMetadata(): Promise<Metadata> {
  const [t] = await Promise.all([getTranslations("meta"), loadCatalog()])
  return {
    title: { default: t("title"), template: "%s | Reroute" },
    description: t("description", { count: destinations.length }),
  }
}

export const viewport: Viewport = { themeColor: "#ffffff" }

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const [{ locale }, version] = await Promise.all([params, loadCatalog()])
  if (!hasLocale(routing.locales, locale)) notFound()
  return (
    <html lang={locale} data-scroll-behavior="smooth" className={fonts}>
      <body>
        <Script src={`/katalog/${version}.js`} strategy="beforeInteractive" />
        <Speech language={locale} messages={messages[locale]}>
          <Providers>{children}</Providers>
        </Speech>
      </body>
    </html>
  )
}
