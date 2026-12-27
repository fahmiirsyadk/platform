"use client"

import { Digits, Inked, Segmented } from "@rent/ui"
import { LaptopIcon, SmartphoneIcon, TabletIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useState } from "react"

type Modem = "4g" | "5g"

const reach: Record<Modem, number> = { "4g": 5, "5g": 16 }

const devices = [
  { name: "phone", icon: SmartphoneIcon, "4g": 3, "5g": 8 },
  { name: "laptop", icon: LaptopIcon, "4g": 1, "5g": 5 },
  { name: "tablet", icon: TabletIcon, "4g": 1, "5g": 3 },
] as const

const body: Record<Modem, string> = { "4g": "/art/modem-duo.webp", "5g": "/art/modem-5g-duo.webp" }

export function ModemCompare() {
  const t = useTranslations("home.modem")
  const [modem, setModem] = useState<Modem>("5g")
  const rows: ReadonlyArray<{ readonly label: string } & Record<Modem, string>> = [
    { label: t("network"), "4g": t("network4g"), "5g": t("network5g") },
    { label: t("speed"), "4g": t("speed4g"), "5g": t("speed5g") },
    { label: t("fit"), "4g": t("fit4g"), "5g": t("fit5g") },
  ]
  const deviceCount: Record<(typeof devices)[number]["name"], (count: number) => string> = {
    phone: (count) => t("phone", { count }),
    laptop: (count) => t("laptop", { count }),
    tablet: (count) => t("tablet", { count }),
  }
  return (
    <>
      <Inked tone="paper" className="billboard-cell content-center">
        <Segmented<Modem>
          label={t("compare")}
          value={modem}
          onValueChange={setModem}
          options={[
            { value: "4g", label: "Pocket WiFi 4G" },
            { value: "5g", label: "Ultra 5G" },
          ]}
        />
        <dl className="mt-5" aria-live="polite">
          {rows.map((row) => (
            <div key={row.label} className="border-t border-line py-3.5">
              <dt className="text-small">{row.label}</dt>
              <dd key={modem} className="swap text-lead font-semibold">
                {row[modem]}
              </dd>
            </div>
          ))}
        </dl>
      </Inked>
      <Inked tone="brand" className="billboard-cell capacity-cell">
        <Image key={modem} src={body[modem]} alt="" width={640} height={1000} sizes="420px" className="capacity-modem" />
        <div className="capacity">
          <p>
            <span className="block text-lead font-semibold">{t("upTo")}</span>
            <Digits text={`${reach[modem]}`} className="display capacity-number" />
            <span className="block max-w-[15ch] text-lead leading-snug font-semibold">{t("online")}</span>
          </p>
          <div className="capacity-examples">
            <p className="mb-1 text-small">{t("example")}</p>
            <ul>
              {devices.map(({ name, icon: Icon, ...count }) => (
                <li key={name} className="capacity-row">
                  <Icon aria-hidden="true" className="size-6" strokeWidth={2} absoluteStrokeWidth />
                  <span className="tnum font-semibold">{deviceCount[name](count[modem])}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Inked>
    </>
  )
}
