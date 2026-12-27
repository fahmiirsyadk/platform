"use client"

import { banners, cheapestAnywhere, startingPrice } from "@rent/catalog"
import type { Banner } from "@rent/domain"
import { Button, Headline, Inked, Ribbon, cn } from "@rent/ui"
import { ArrowRightIcon, PauseIcon, PlayIcon } from "lucide-react"
import { LazyMotion, useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import type { Photo } from "@/content/photos"
import { BookingCard } from "@/features/booking/card"
import { type Trip, stepAtom, tripAtom } from "@/features/booking/state"
import { useStartTrip } from "@/features/booking/use-start-trip"
import { useLocal } from "@/i18n/local"
import { loadMotion } from "@/lib/load-motion"
import { useHydrated } from "@/lib/use-hydrated"
import { useIdle } from "@/lib/use-idle"
import { useAtomInitialValues, useAtomValue } from "@/lib/atoms"

const HOLD = 7000

function Column({ index, up, order, className, children }: { readonly index: number; readonly up: boolean; readonly order: number; readonly className?: string; readonly children: (banner: Banner) => ReactNode }) {
  const away = up ? 100 : -100
  return (
    <div className={cn("mosaic-column", className)}>
      <LazyMotion features={loadMotion} strict>
        {banners.map((banner, i) => {
          const active = i === index
          return (
            <m.div
              key={banner.id}
              data-active={active || undefined}
              inert={!active}
              className="absolute inset-0"
              initial={false}
              animate={{ y: active ? "0%" : ["0%", `${-away}%`, `${away}%`] }}
              transition={active ? { duration: 0.75, delay: order * 0.07, ease: [0.2, 0, 0, 1] } : { duration: 0.75, delay: order * 0.07, times: [0, 0.999, 1], ease: [0.2, 0, 0, 1] }}
            >
              {children(banner)}
            </m.div>
          )
        })}
      </LazyMotion>
    </div>
  )
}

function Shot({ photo, first, soon }: { readonly photo: Photo; readonly first: boolean; readonly soon: boolean }) {
  return (
    <div className={cn("shot", photo.cutout && "shot-cutout")}>
      <Image src={photo.src} alt="" fill sizes="(width < 768px) 50vw, 45vw" quality={90} loading={first || soon ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} style={{ objectPosition: photo.focus }} className={photo.cutout ? "object-contain" : "object-cover"} />
    </div>
  )
}

interface HeroProps {
  readonly initial: Trip
  readonly seeded: boolean
  readonly children?: ReactNode
}

export function Hero({ initial, seeded, children }: HeroProps) {
  const t = useTranslations("home.hero")
  const { rupiah, say } = useLocal()
  useAtomInitialValues(seeded ? [[tripAtom, initial]] : [])
  const { product } = useAtomValue(tripAtom)
  const step = useAtomValue(stepAtom)
  const { start, going } = useStartTrip()
  const reduced = useReducedMotion() ?? false
  const calm = useHydrated() && reduced
  const [{ index, turns }, setSlide] = useState({ index: 0, turns: 0 })
  const idle = useIdle()
  const [playing, setPlaying] = useState(true)
  const [resting, setResting] = useState(false)
  const mosaic = useRef<HTMLDivElement>(null)
  const auto = playing && !calm && !resting && step === null

  const show = (next: number) => setSlide((now) => (now.index === next ? now : { index: next, turns: now.turns + 1 }))

  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(() => {
      if (!document.hidden) show((index + 1) % banners.length)
    }, HOLD)
    return () => clearTimeout(timer)
  }, [auto, index])

  const known = useRef(product)
  useEffect(() => {
    if (known.current === product) return
    known.current = product
    setPlaying(false)
    const slide = banners.findIndex((b) => b.kind === product)
    if (slide >= 0) show(slide)
  }, [product])

  return (
    <section aria-labelledby="judul">
      <h1 id="judul" className="sr-only">
        {t("title")}
      </h1>
      <div
        ref={mosaic}
        role="group"
        aria-roledescription="carousel"
        aria-label={t("carousel")}
        className="mosaic"
        style={{ "--columns": banners[index]?.columns } as CSSProperties}
        onPointerEnter={() => setResting(true)}
        onPointerLeave={() => {
          setResting(false)
          mosaic.current?.style.removeProperty("--px")
          mosaic.current?.style.removeProperty("--py")
        }}
        onPointerMove={(event) => {
          if (calm || event.pointerType !== "mouse" || !mosaic.current) return
          mosaic.current.style.setProperty("--px", `${(event.clientX / innerWidth - 0.5) * -18}px`)
          mosaic.current.style.setProperty("--py", `${(event.clientY / innerHeight - 0.5) * -12}px`)
        }}
        onFocus={() => setResting(true)}
        onBlur={() => setResting(false)}
      >
        <Column index={index} up order={0} className="mosaic-left">
          {(banner) => <Shot photo={banner.left} first={banner === banners[0]} soon={idle || turns > 0} />}
        </Column>
        <Column index={index} up={false} order={1} className="mosaic-text">
          {(banner) => {
            const price = banner.destination ? startingPrice(banner.destination, banner.kind) : cheapestAnywhere(banner.kind)
            const current = banner === banners[index]
            const copy = say(banner)
            return (
              <div className={cn("message", `tone-${banner.tone}`)}>
                <Ribbon tone={banner.tone} shape={banner.shape} run={current ? turns : 0} className="-z-1" />
                <Headline script={copy.script}>{copy.title}</Headline>
                <p className="mt-5 max-w-[34ch] font-medium">{copy.text}</p>
                <Button
                  tone={banner.tone === "sun" ? "ink" : "sun"}
                  size="lg"
                  busy={going && current && t("opening")}
                  onClick={() => start({ product: banner.kind, ...(banner.destination ? { destination: banner.destination } : {}) })}
                  className="group mt-6"
                >
                  {copy.action}
                  <ArrowRightIcon aria-hidden="true" className="size-5 transition-[translate] duration-250 ease-stop group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
                </Button>
                {price ? <p className="tnum mt-4 font-semibold">{banner.kind === "wifi" ? t("fromDay", { price: rupiah(price) }) : t("from", { price: rupiah(price) })}</p> : null}
                <div className="mosaic-nav">
                  {banners.map(({ id, ...rest }, i) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={t("showSlide", { name: say(rest).name })}
                      aria-current={i === index || undefined}
                      data-auto={(auto && i === index) || undefined}
                      onClick={() => {
                        setPlaying(false)
                        show(i)
                      }}
                      className="mosaic-dot"
                    />
                  ))}
                  {calm ? null : (
                    <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? t("pause") : t("play")} className="grid size-11 cursor-pointer place-items-center rounded">
                      {playing ? <PauseIcon aria-hidden="true" className="size-3.5" fill="currentColor" strokeWidth={0} /> : <PlayIcon aria-hidden="true" className="size-3.5" fill="currentColor" strokeWidth={0} />}
                    </button>
                  )}
                </div>
              </div>
            )
          }}
        </Column>
        <Column index={index} up order={2} className="mosaic-right">
          {(banner) => <Shot photo={banner.right} first={banner === banners[0]} soon={idle || turns > 0} />}
        </Column>
      </div>
      <Inked tone="paper" className="z-10 flow-root bg-brand-tint">
        <div className="shell hero-dock">
          <BookingCard layout="bar" />
        </div>
        {children}
      </Inked>
    </section>
  )
}
