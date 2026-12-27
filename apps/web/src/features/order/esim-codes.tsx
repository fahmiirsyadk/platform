"use client"

import { Button, Chips, QrPass, Segmented, toast } from "@rent/ui"
import { CopyIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { QRCodeSVG } from "qrcode.react"
import { useState } from "react"
import { useOpenAccount } from "@/features/account/open"
import { copyCode } from "@/lib/copy-code"
import { type Os, osOptions, useInstallSteps } from "@/lib/esim-steps"

const thisPhone = (): Os => (/Android/.test(navigator.userAgent) ? "android" : "iphone")

export function EsimCodes({ esims, place, locked = false }: { readonly esims: ReadonlyArray<string>; readonly place: string; readonly locked?: boolean }) {
  const t = useTranslations("order.esim")
  const openAccount = useOpenAccount()
  const [at, setAt] = useState(0)
  const [os, setOs] = useState(thisPhone)
  const steps = useInstallSteps(os, place)
  const code = esims[at]
  if (code === undefined) {
    if (!locked) return null
    return (
      <section aria-labelledby="kode-esim" className="grid justify-items-start gap-4 border-t border-line px-6 py-6 md:px-8">
        <h2 id="kode-esim" className="text-lead font-semibold">
          {t("lockedTitle")}
        </h2>
        <p className="max-w-[54ch] text-ink-soft">{t("lockedText")}</p>
        <Button tone="brand" onClick={() => openAccount()}>
          {t("signIn")}
        </Button>
      </section>
    )
  }
  const many = esims.length > 1
  const name = many ? t("numbered", { number: at + 1 }) : t("name")
  return (
    <section aria-labelledby="kode-esim" className="border-t border-line">
      {many ? (
        <div className="grid gap-4 px-6 py-6 md:px-8">
          <h2 id="kode-esim" className="text-lead font-semibold">
            {t("count", { count: esims.length })}
          </h2>
          <Chips
            joined
            label={t("pick")}
            value={String(at)}
            onValueChange={(next) => setAt(Number(next))}
            options={esims.map((_, i) => ({
              value: String(i),
              label: (
                <span className="tnum">
                  <span className={esims.length > 3 ? "max-md:sr-only" : undefined}>{t("name")} </span>
                  {i + 1}
                </span>
              ),
            }))}
          />
        </div>
      ) : (
        <h2 id="kode-esim" className="sr-only">
          {t("qrTitle")}
        </h2>
      )}
      <QrPass
        code={<QRCodeSVG key={code} value={code} size={240} aria-label={t("qrLabel", { name })} />}
        action={
          <Button
            tone="sun"
            onClick={async () => {
              if (await copyCode(code)) toast(t("copied", { name }), { description: t("copiedNote") })
              else toast(t("failed"), { description: code })
            }}
          >
            <CopyIcon aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
            {t("copy", { name })}
          </Button>
        }
        aside={<Segmented<Os> label={t("system")} value={os} onValueChange={setOs} options={osOptions} />}
        steps={steps}
        note={t("note")}
      />
    </section>
  )
}
