"use client"

import { type Order, type PaymentMethod, simulatedPayCode } from "@rent/domain"
import { Alert, Button, Inked, StepMark, keyClass } from "@rent/ui"
import { Exit } from "effect"
import { QRCodeSVG } from "qrcode.react"
import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { PayLogo } from "@/components/pay-logo"
import { useLocal, type Translate } from "@/i18n/local"
import { confirmPaymentAtom, forOrder, sandboxPayAtom } from "@/lib/api"
import { useSetAtom } from "@/lib/atoms"
import { useSandbox } from "@/lib/use-sandbox"
import { useSecondsLeft } from "@/lib/use-seconds-left"
import { CopyButton } from "./copy-button"
import { useOrderWords } from "./copy"

const hours = {
  id: new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
  en: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }),
}

function useCountdown(until: number): string {
  const seconds = useSecondsLeft(until)
  if (seconds === null) return "--:--"
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
}

const sampleNumber = (code: string): string => {
  const sum = Array.from(code).reduce((total, char) => (total * 31 + char.charCodeAt(0)) % 100_000_000, 7)
  return `00000000${String(sum).padStart(8, "0")}`
}

const spaced = (digits: string): string => digits.replace(/(\d{4})(?=\d)/g, "$1 ")

const logoOf: Partial<Record<PaymentMethod, string>> = { qris: "QRIS", "va/bca": "BCA", "va/mandiri": "Mandiri", "va/bni": "BNI", "va/permata": "Permata" }

const vaBank = { "va/bca": "BCA", "va/bni": "BNI", "va/bri": "BRI", "va/mandiri": "Mandiri", "va/permata": "Permata" } as const

type Guide = { readonly kind: "qr" | "number" | "card"; readonly label: string; readonly steps: ReadonlyArray<string> }

function guideFor(method: PaymentMethod, name: string, t: Translate<"checkout.payment">): Guide {
  if (method === "qris") return { kind: "qr", label: t("guide.qrisCode"), steps: [t("guide.qris1"), t("guide.scan"), t("guide.match")] }
  if (method === "card" || method === "debit") return { kind: "card", label: name, steps: [t("guide.card1"), t("guide.card2"), t("guide.card3")] }
  if (method.startsWith("ewallet/")) return { kind: "qr", label: t("guide.ewalletCode", { name }), steps: [t("guide.ewallet1", { name }), t("guide.ewallet2"), t("guide.match")] }
  if (method.startsWith("va/")) return { kind: "number", label: t("guide.vaNumber", { name }), steps: [t("guide.va1", { bank: vaBank[method as keyof typeof vaBank] }), t("guide.va2"), t("guide.va3")] }
  return { kind: "number", label: t("guide.alfamartCode"), steps: [t("guide.outlet1"), t("guide.outlet2"), t("guide.outlet3")] }
}

const kindOfCode = (code: string | null): "qr" | "number" | undefined => (code === null ? undefined : /^\d{6,30}$/.test(code) ? "number" : "qr")

export function Payment({ order }: { readonly order: Order }) {
  const t = useTranslations("checkout.payment")
  const { language, rupiah } = useLocal()
  const { paymentName } = useOrderWords()
  const left = useCountdown(order.payBefore)
  const confirm = useSetAtom(confirmPaymentAtom, { mode: "promiseExit" })
  const pay = useSetAtom(sandboxPayAtom, { mode: "promiseExit" })
  const [checked, setChecked] = useState(false)
  const [checking, check] = useTransition()
  const [paying, settle] = useTransition()
  const name = paymentName(order.paymentMethod)
  const guide = guideFor(order.paymentMethod, name, t)
  const sandbox = useSandbox()
  const live = order.payCode !== simulatedPayCode || sandbox === false
  const payCode = order.payCode === simulatedPayCode ? null : order.payCode
  const unopened = live && order.payLink === null
  const kind = live ? kindOfCode(payCode) : guide.kind
  const code = live ? (payCode ?? "") : guide.kind === "qr" ? t("simulatedCode", { code: order.code }) : sampleNumber(order.code)
  const logo = logoOf[order.paymentMethod]
  const statusText = unopened
    ? checked ? t("waiting") : ""
    : checked
      ? t("notPaid")
      : live ? t("checking") : sandbox ? t("demo") : ""
  return (
    <div className="grid gap-6">
      <h1 className="display text-title">{t("title")}</h1>
      <div className="overflow-clip rounded-dock bg-white">
        <Inked tone="brand" shape="belok" run="diam" className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 overflow-clip p-6 md:px-9 md:py-8">
          <p>
            <span className="mb-1 flex items-center gap-2.5">
              {name}
              {logo ? <PayLogo name={logo} /> : null}
            </span>
            <span className="display tnum block text-title">{rupiah(order.quote.total)}</span>
          </p>
          <p>
            <span className="block">{t("payBefore", { time: hours[language].format(order.payBefore) })}</span>
            <span className="display tnum block text-title">{left}</span>
          </p>
        </Inked>

        <div className="grid gap-8 p-6 md:p-9">
          {unopened ? (
            <Alert tone="warning" title={t("notReadyTitle")}>
              {t("notReadyText")}
            </Alert>
          ) : null}
          {kind === "qr" ? (
            <div className="grid items-center gap-x-10 gap-y-6 md:grid-cols-[auto_1fr]">
              <QRCodeSVG value={code} size={220} aria-label={live ? guide.label : t("sampleQr", { label: guide.label })} className="h-auto w-full max-w-55" />
              <Steps steps={guide.steps} />
            </div>
          ) : null}
          {kind === "number" ? (
            <div>
              <p className="text-small text-ink-soft">
                {guide.kind === "number" ? guide.label : t("paymentNumber")}
                {live ? null : t("exampleTag")}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-x-6">
                <p className="display tnum rounded bg-brand-tint px-4 py-3 text-heading text-brand-deep">{spaced(code)}</p>
                <CopyButton value={code} label={t("copyNumber")} done={t("numberCopied")} />
              </div>
            </div>
          ) : null}
          {(kind === "number" && guide.kind === "number") || kind === "card" ? <Steps steps={guide.steps} /> : null}
          {order.payLink ? (
            <a href={order.payLink} target="_blank" rel="noopener noreferrer" className={keyClass(kind ? "white" : "brand", "lg", "justify-self-start")}>
              {kind ? t("openPage") : t("payNow")}
            </a>
          ) : null}

          <div className="grid gap-4 border-t border-line pt-7">
            <div className="flex flex-wrap gap-3">
              <Button
                tone={order.payLink && !kind ? "white" : "brand"}
                size="lg"
                busy={checking && t("checkingNow")}
                onClick={() =>
                  check(async () => {
                    const exit = await confirm(forOrder(order.code))
                    setChecked(!(unopened && Exit.isSuccess(exit)))
                  })
                }
              >
                {unopened ? t("retry") : t("paid")}
              </Button>
              {sandbox && !live ? (
                <Button tone="white" size="lg" busy={paying && t("simulating")} onClick={() => settle(async () => void (await pay(forOrder(order.code))))}>
                  {t("simulate")}
                </Button>
              ) : null}
            </div>
            <p role="status" className="text-small text-ink-soft">
              {statusText}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <p>
          <span className="text-ink-soft">{t("orderCode")}</span> <span className="font-semibold">{order.code}</span>
        </p>
        <CopyButton value={order.code} label={t("copyCode")} done={t("codeCopied")} />
      </div>
    </div>
  )
}

const Steps = ({ steps }: { readonly steps: ReadonlyArray<string> }) => (
  <ol className="grid gap-3">
    {steps.map((step, i) => (
      <li key={step} className="flex items-baseline gap-4">
        <StepMark n={i + 1} />
        {step}
      </li>
    ))}
  </ol>
)
