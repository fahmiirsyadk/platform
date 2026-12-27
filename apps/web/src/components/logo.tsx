import { Wordmark } from "@rent/art/brand"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"

export const Logo = ({ className = "" }: { readonly className?: string }) => {
  const t = useTranslations("chrome.logo")
  return (
    <Link href="/" aria-label={t("home")} className={`block shrink-0 ${className}`}>
      <Wordmark className="h-auto w-full" />
    </Link>
  )
}
