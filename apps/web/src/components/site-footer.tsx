import { Wordmark } from "@rent/art/brand"
import { links, office, popularDestinations } from "@rent/catalog"
import { Inked } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"
import { Link } from "@/i18n/navigation"
import { useProductWords } from "@/lib/product"
import { Logo } from "./logo"

const link = "inline-flex min-h-10 items-center text-small underline-offset-4 hover:underline"

export function SiteFooter() {
  const t = useTranslations("chrome.footer")
  const { say } = useLocal()
  const { productName } = useProductWords()
  const shop = say(office)
  const groups = [
    {
      title: t("order"),
      items: [
        { label: productName.wifi, href: "/?produk=wifi" },
        { label: productName.esim, href: "/?produk=esim" },
        { label: productName.sim, href: "/?produk=sim" },
        { label: t("track"), href: "/pesanan" },
      ],
    },
    {
      title: t("popular"),
      items: popularDestinations.slice(0, 5).map((destination) => ({ label: say(destination).name, href: `/ke/${destination.slug}` })),
    },
    {
      title: t("help"),
      items: [
        { label: t("stay"), href: "/#jadwal" },
        { label: t("split"), href: "/#patungan" },
        { label: t("faq"), href: "/#bantuan" },
        { label: t("consultant"), href: links.whatsapp },
      ],
    },
  ]
  return (
    <Inked as="footer" tone="brand" className="overflow-clip">
      <div className="shell grid gap-x-10 gap-y-12 pt-20 sm:grid-cols-3 lg:grid-cols-[1.7fr_1fr_1fr_1.2fr]">
        <div className="sm:col-span-3 lg:col-span-1">
          <Logo className="w-44" />
          <address className="mt-6 text-small not-italic">
            {shop.name}
            <br />
            {shop.address}
            <br />
            {shop.hours}
          </address>
        </div>
        {groups.map(({ title, items }) => (
          <nav key={title} aria-label={title}>
            <h2 className="text-small font-semibold">{title}</h2>
            <ul className="mt-2">
              {items.map(({ label, href }) => (
                <li key={label}>
                  <Link href={href} className={link}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="shell mt-16">
        <Wordmark label="" className="block h-auto w-full text-sun" />
        <p className="mt-6 pb-8 text-caption text-ink-soft">{t("disclaimer")}</p>
      </div>
    </Inked>
  )
}
