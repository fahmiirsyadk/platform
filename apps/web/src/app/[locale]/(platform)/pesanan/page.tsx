import { Headline, Inked } from "@rent/ui"
import type { Metadata } from "next"
import { useTranslations } from "next-intl"
import { getTranslations } from "next-intl/server"
import Image from "next/image"
import { photos } from "@/content/photos"
import { FindForm } from "@/features/order/find-form"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("track") })

export default function FindOrderPage() {
  const t = useTranslations("chrome.track")
  return (
    <Inked tone="brand" shape="beranda" className="entry mb-20 md:mb-28">
      <div className="entry-side">
        <Headline as="h1" script={t("script")}>
          {t("lead")}
        </Headline>
        <FindForm />
      </div>
      <div className="entry-photo">
        <Image src={photos.potret} alt="" fill sizes="(width < 1024px) 100vw, 50vw" quality={90} loading="eager" fetchPriority="high" className="object-cover object-[50%_28%]" />
      </div>
    </Inked>
  )
}
