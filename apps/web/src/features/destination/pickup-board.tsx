import { booths, links, office } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Badge, textLinkClass } from "@rent/ui"
import { Building2Icon, PlaneTakeoffIcon, TruckIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"
import { photos } from "@/content/photos"
import { personShot } from "@/content/people"
import { useProductWords } from "@/lib/product"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

interface PickupBoardProps {
  readonly product: Exclude<ProductKind, "esim">
  readonly byCourier: boolean
}

export function PickupBoard({ product, byCourier }: PickupBoardProps) {
  const t = useTranslations("destination.pickup")
  const { say } = useLocal()
  const { productUnit } = useProductWords()
  const booth = personShot("5-booth")
  const unit = productUnit[product]
  const headOffice = say(office)
  return (
    <section aria-labelledby="cara-terima" className="band-top shell">
      <h2 id="cara-terima" className="display text-heading">
        {t("title")}
      </h2>
      <div className="pickup-board mt-6">
        <div className="pickup-photo">
          <Image src={booth?.src ?? photos.potret} alt="" fill sizes="(width < 1024px) 100vw, 40vw" className="object-cover" style={{ objectPosition: booth ? "50% 50%" : "40% 30%" }} />
        </div>
        <ul className="pickup-ways">
          <li>
            <span aria-hidden="true" className="pickup-icon mb-0!">
              <PlaneTakeoffIcon {...line} />
            </span>
            <div>
              <h3 className="control">{t("booth")}</h3>
              <p className="mt-1 text-small text-ink-soft">{t("boothHint", { unit })}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {booths.map((b) => (
                  <li key={b.id}>
                    <Badge className="bg-white">{say(b).short}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <li>
            <span aria-hidden="true" data-disabled={byCourier ? undefined : ""} className="pickup-icon mb-0!">
              <TruckIcon {...line} />
            </span>
            <div>
              <h3 className="control">{t("delivery")}</h3>
              <p className="mt-1 text-small text-ink-soft">{byCourier ? t("courier") : t("noCourier")}</p>
            </div>
          </li>
          <li>
            <span aria-hidden="true" className="pickup-icon mb-0!">
              <Building2Icon {...line} />
            </span>
            <div>
              <h3 className="control">{t("office")}</h3>
              <p className="mt-1 text-small text-ink-soft">{t("officeLine", { name: headOffice.name, address: headOffice.address, hours: headOffice.hours })}</p>
              <a href={links.maps} target="_blank" rel="noreferrer" className={textLinkClass("mt-2 inline-block text-small")}>
                {t("maps")}
              </a>
            </div>
          </li>
        </ul>
      </div>
    </section>
  )
}
