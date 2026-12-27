import { Headline, Inked } from "@rent/ui"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { KeyLink } from "@/components/key-link"
import { LateCatalog } from "@/components/late-catalog"
import { SiteFrame } from "@/components/site-frame"
import { TripFinderLazy } from "@/features/search/trip-finder-lazy"
import { loadCatalog } from "@/lib/catalog"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("missing") })

export default async function NotFound() {
  const [t, version] = await Promise.all([getTranslations("chrome.notFound"), loadCatalog()])
  return (
    <LateCatalog version={version}>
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
            <KeyLink href="/" tone="white" size="md">
              {t("home")}
            </KeyLink>
          </div>
        </Inked>
      </SiteFrame>
    </LateCatalog>
  )
}
