"use client"

import { addDays, addWorkingDays, returnDeadline } from "@rent/domain"
import { Inked, Mascot } from "@rent/ui"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { photos } from "@/content/photos"
import { tripAtom } from "@/features/booking/state"
import { useLocal } from "@/i18n/local"
import { useAtomValue } from "@/lib/atoms"
import { useToday } from "@/lib/use-today"
import { SectionTitle } from "./section-title"

interface Stop {
  readonly id: string
  readonly date: string
  readonly name: string
  readonly title: string
  readonly text: string
  readonly photo?: { readonly src: string; readonly focus: string }
}

export function Journey() {
  const t = useTranslations("home.journey")
  const { formatDate } = useLocal()
  const trip = useAtomValue(tripAtom)
  const today = useToday() ?? "2026-12-25"
  const [open, setOpen] = useState("ambil")
  const start = trip.start ?? addDays(today, 10)
  const end = trip.end ?? addDays(start, 6)
  const due = returnDeadline(end)
  const stops: ReadonlyArray<Stop> = [
    { id: "ambil", date: formatDate(addDays(start, -2), "day"), name: t("pickupName"), title: t("pickupTitle"), text: t("pickupText"), photo: { src: photos.potret, focus: "40% 30%" } },
    { id: "mendarat", date: formatDate(start, "day"), name: t("onName"), title: t("onTitle"), text: t("onText"), photo: { src: "/photos/hero-travel.jpg", focus: "62% 28%" } },
    { id: "jalan", date: `${formatDate(start, "short")} – ${formatDate(end, "short")}`, name: t("tripName"), title: t("tripTitle"), text: t("tripText"), photo: { src: photos.meja, focus: "50% 52%" } },
    { id: "kembali", date: formatDate(due, "day"), name: t("backName"), title: t("backTitle"), text: t("backText", { date: formatDate(addWorkingDays(due, 3), "day") }) },
  ]
  return (
    <section id="jadwal" aria-labelledby="judul-jadwal" className="shell">
      <div className="band-top pb-10">
          <SectionTitle id="judul-jadwal" script={t("script")} text={trip.start ? t("known") : t("sample")}>
            {t("title")}
          </SectionTitle>
      </div>
      <ol className="route">
        {stops.map(({ id, date, name, title, text, photo }, i) => {
          const active = open === id
          return (
            <Inked as="li" key={id} tone={active ? "brand" : "paper"} data-open={active || undefined} className="route-stop">
              <h3>
                <button type="button" aria-expanded={active} aria-controls={`langkah-${id}`} onClick={() => setOpen(id)} className="route-head">
                  <span className="display text-heading">{i + 1}</span>
                  <span className="route-name display text-heading">{name}</span>
                </button>
              </h3>
              <div id={`langkah-${id}`} inert={!active} className="route-body">
                <div className="route-text">
                  <p className="tnum inline-block rounded-[7px] bg-sun px-2.5 py-1 text-small font-semibold text-ink">{date}</p>
                  <p className="display mt-2 text-title">{title}</p>
                  <p className="mt-4 max-w-[38ch] text-lead">{text}</p>
                </div>
                <div className="route-photo">
                  {photo ? <Image src={photo.src} alt="" fill sizes="(width < 1024px) 100vw, 45vw" quality={90} className="object-cover" style={{ objectPosition: photo.focus }} /> : <Mascot mood="happy" size={190} />}
                </div>
              </div>
            </Inked>
          )
        })}
      </ol>
    </section>
  )
}
