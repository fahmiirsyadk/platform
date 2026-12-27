"use client"

import { bestFor, findDestination, isBookable, productCards, tripCosts } from "@rent/catalog"
import { type ProductKind, maxPeople } from "@rent/domain"
import { Button, Chips, Digits, Inked, Mascot, PeoplePicker, cn } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { ProductGlyph } from "@/components/product-object"
import { tripAtom } from "@/features/booking/state"
import { useStartTrip } from "@/features/booking/use-start-trip"
import { useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { useProductWords, productKinds, toneFor } from "@/lib/product"
import { SectionTitle } from "./section-title"

const crowdKeys = ["solo", "pair", "trio", "four", "five"] as const

type Phone = "bisa" | "belum"

const lengths = [3, 5, 7, 10, 14] as const

export function Products() {
  const t = useTranslations("home.products")
  const { rupiah, say } = useLocal()
  const { productName, productAction, countUnits } = useProductWords()
  const [trip, setTrip] = useAtom(tripAtom)
  const { start, going } = useStartTrip()
  const [picked, setPicked] = useState<ProductKind | null>(null)
  const [days, setDays] = useState(7)
  const [phone, setPhone] = useState<Phone>("bisa")
  const slug = trip.destination && productKinds.every((kind) => isBookable(trip.destination ?? "", kind)) ? trip.destination : "japan"
  const destination = findDestination(slug)
  const place = destination ? say(destination).name : undefined
  const shape = { slug, people: trip.people, days, esimReady: phone === "bisa" }
  const costs = tripCosts(shape)
  const best = bestFor(shape)
  const crowdKey = crowdKeys[trip.people - 1]
  const crowd = crowdKey ? t(`crowd.${crowdKey}`) : t("people", { count: trip.people })
  const facts: Record<ProductKind, ReadonlyArray<string>> = {
    wifi: [t("facts.wifiShared"), t("facts.wifiDrop")],
    esim: [t("facts.esimData"), t("facts.esimNothing")],
    sim: [t("facts.simData"), t("facts.simDelivered")],
  }
  return (
    <section id="produk" aria-labelledby="judul-produk">
      <div className="band bg-fog">
        <div id="patungan" className="shell">
          <SectionTitle
            id="judul-produk"
            script={t("script")}
            aside={
              <div className="flex items-center gap-4" aria-live="polite">
                <Mascot key={best?.kind} mood="happy" size={56} />
                <p className="max-w-[24ch] text-lead font-semibold">{best ? t("best", { crowd, days, place: place ?? "", product: productName[best.kind] }) : null}</p>
              </div>
            }
          >
            {t("title")}
          </SectionTitle>
          <div className="quiz">
            <div className="quiz-asks">
              <div className="quiz-ask">
                <p className="font-semibold">{t("who")}</p>
                <PeoplePicker label={t("peopleLabel")} value={trip.people} max={maxPeople} onValueChange={(people) => setTrip({ ...trip, people })} />
              </div>
              <div className="quiz-ask">
                <p className="font-semibold">{t("howLong")}</p>
                <Chips joined label={t("lengthLabel")} value={`${days}`} onValueChange={(value) => setDays(Number(value))} options={lengths.map((n) => ({ value: `${n}`, label: `${n}` }))} />
              </div>
              <div className="quiz-ask">
                <p className="font-semibold">{t("phoneEsim")}</p>
                <Chips<Phone>
                  joined
                  label={t("esimLabel")}
                  value={phone}
                  onValueChange={setPhone}
                  options={[
                    { value: "bisa", label: t("can") },
                    { value: "belum", label: t("cannot") },
                  ]}
                />
              </div>
            </div>
      <ul className="chooser">
        {productKinds.map((kind) => {
          const cost = costs.find((c) => c.kind === kind)
          const blocked = kind === "esim" && phone === "belum"
          const top = best?.kind === kind
          const photo = productCards.find((card) => card.kind === kind)?.home
          return (
            <Inked as="li" key={kind} tone={toneFor(top)} data-top={top || undefined} className="chooser-panel">
              <div className="chooser-text">
                <div className="flex min-h-10 items-center justify-between gap-3">
                  <ProductGlyph kind={kind} className="size-12" />
                  {top ? <span className="stamp">{t("stamp")}</span> : null}
                </div>
                <h3 className="display mt-6 text-heading">{productName[kind]}</h3>
                {blocked || !cost ? (
                  <p className="mt-3 max-w-[26ch] text-lead font-semibold">{blocked ? t("blocked") : t("askPrice")}</p>
                ) : (
                  <>
                    <p className="tnum mt-3">
                      <Digits text={rupiah(cost.each)} className="display chooser-price" />
                      <span className="block font-semibold">{t("perPerson")}</span>
                    </p>
                    <p className="tnum mt-3 text-small">{t("total", { total: rupiah(cost.total), units: countUnits(kind, cost.units) })}</p>
                  </>
                )}
                <ul className="mt-5 grid gap-1.5">
                  {facts[kind].map((fact) => (
                    <li key={fact} className="border-t border-line pt-1.5 text-small">
                      {fact}
                    </li>
                  ))}
                </ul>
                <Button
                  tone={top ? "sun" : "white"}
                  size="lg"
                  disabled={blocked}
                  busy={going && picked === kind && t("opening")}
                  onClick={() => {
                    setPicked(kind)
                    start({ product: kind }, trip.destination ? undefined : "where")
                  }}
                  className="group mt-7 justify-self-start"
                >
                  {productAction[kind]}
                  <ArrowRightIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
                </Button>
              </div>
              {photo ? (
                <div aria-hidden="true" className={cn("chooser-photo", photo.cutout && "chooser-photo-cutout")}>
                  <Image src={photo.src} alt="" fill sizes="(width < 1024px) 100vw, 42vw" quality={90} style={{ objectPosition: photo.focus }} className={photo.cutout ? "object-contain" : "object-cover"} />
                </div>
              ) : null}
            </Inked>
          )
        })}
      </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
