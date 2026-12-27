import { Headline, Inked, keyClass } from "@rent/ui"
import type { Metadata } from "next"
import { useTranslations } from "next-intl"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"
import { SiteFrame } from "@/components/site-frame"
import { TripFinderLazy } from "@/features/search/trip-finder-lazy"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("missing") })

export default function NotFound() {
  const t = useTranslations("chrome.notFound")
  return (
    <SiteFrame>
      <Inked tone="brand" shape="beranda" className="mb-20 grid min-h-[70svh] content-center md:mb-28">
        <div className="shell grid grid-cols-[minmax(0,1fr)] justify-items-start gap-6 py-16">
          <Headline as="h1" script={t("script")}>
            {t("title")}
          </Headline>
          <p>{t("body")}</p>
          <div className="w-full max-w-2xl">
            <TripFinderLazy action="sun" />
          </div>
          <Link href="/" className={keyClass("white", "md")}>
            {t("home")}
          </Link>
        </div>
      </Inked>
    </SiteFrame>
  )
}
