"use client"

import { Button, Empty, keyClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"

export default function PlatformError({ retry }: { readonly retry: () => void }) {
  const t = useTranslations("chrome.error")
  return (
    <div role="alert" className="shell grid min-h-[60svh] content-center py-20">
      <Empty
        title={t("title")}
        action={
          <div className="flex flex-wrap gap-3">
            <Button tone="brand" size="lg" onClick={retry}>
              {t("retry")}
            </Button>
            <Link href="/pesanan" className={keyClass("white", "lg")}>
              {t("track")}
            </Link>
          </div>
        }
      >
        {t("body")}
      </Empty>
    </div>
  )
}
