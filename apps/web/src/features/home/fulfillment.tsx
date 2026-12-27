import { booths, links, office } from "@rent/catalog"
import { Badge, Headline, Inked, Mascot, keyClass } from "@rent/ui"
import Image from "next/image"
import { useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { useLocal } from "@/i18n/local"

const airportCode: Readonly<Record<string, string>> = {
  "cgk-t3": "CGK · T3",
  "cgk-t2f": "CGK · T2F",
  sub: "SUB",
}

function DuotoneBackdrop({ src, focus, heightClass }: { readonly src: string; readonly focus: string; readonly heightClass: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 isolate overflow-hidden bg-white ${heightClass}`}
      style={{
        maskImage: "linear-gradient(to bottom, rgb(0 0 0 / 0.9) 0%, rgb(0 0 0 / 0.42) 56%, transparent 100%)",
        WebkitMaskImage: "linear-gradient(to bottom, rgb(0 0 0 / 0.9) 0%, rgb(0 0 0 / 0.42) 56%, transparent 100%)",
      }}
    >
      <Image
        src={src}
        alt=""
        fill
        sizes="(width < 1024px) 100vw, 40vw"
        style={{ objectPosition: focus }}
        className="object-cover opacity-85 grayscale brightness-110 contrast-115"
      />
      <span className="absolute inset-0 bg-brand mix-blend-screen" />
    </span>
  )
}

export function Fulfillment() {
  const t = useTranslations("home.fulfillment")
  const { say } = useLocal()
  return (
    <section aria-labelledby="judul-ambil" className="band-top shell">
      <div className="billboard border border-line bg-white" style={{ "--columns": "1.3fr 1fr 0.8fr" } as CSSProperties}>
        <Inked tone="paper" className="billboard-cell content-between gap-10 bg-white!">
          <DuotoneBackdrop src="/photos/bandara.jpg" focus="50% 35%" heightClass="h-56" />
          <div className="relative z-1 pt-8">
            <Headline id="judul-ambil" script={t("script")}>
              {t("title")}
            </Headline>
          </div>
          <ul className="relative z-1">
            {booths.map((booth) => (
              <li key={booth.id} className="flex items-center justify-between gap-4 border-t border-line py-3.5">
                <span className="min-w-0">
                  <span className="block font-semibold">{say(booth).name}</span>
                  <span className="block text-small text-ink-soft">{say(booth).place}</span>
                </span>
                <Badge tone="sun" className="shrink-0">
                  {airportCode[booth.id] ?? booth.short}
                </Badge>
              </li>
            ))}
          </ul>
        </Inked>

        <Inked tone="paper" className="billboard-cell content-between gap-8 bg-white! max-lg:border-t max-lg:border-line">
          <div className="relative flex items-end justify-start border-b-2 border-dashed border-line pb-3">
            <Mascot mood="deliver" size={148} className="text-brand" />
          </div>
          <div>
            <h3 className="display text-title">{t("home")}</h3>
            <p className="mt-4 max-w-[36ch] text-lead">{t("homeText")}</p>
          </div>
        </Inked>

        <Inked tone="paper" className="billboard-cell content-between gap-8 bg-white! max-lg:border-t max-lg:border-line">
          <DuotoneBackdrop src="/photos/kantor.jpg" focus="50% 25%" heightClass="h-64" />
          <div className="relative z-1 pt-24">
            <h3 className="display text-heading">{t("office")}</h3>
          </div>
          <div className="relative z-1">
            <p className="font-semibold">{say(office).name}</p>
            <p className="mt-1 text-small text-ink-soft">{office.address}</p>
            <p className="mt-1 text-small text-ink-soft">{say(office).hours}</p>
            <a href={links.maps} target="_blank" rel="noreferrer" className={keyClass("sun", "md", "mt-5 justify-self-start")}>
              {t("maps")}
            </a>
          </div>
        </Inked>
      </div>
    </section>
  )
}
