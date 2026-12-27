"use client"

import { type DeviceKind, askConsultant, searchDevices } from "@rent/catalog"
import { ActionRow, Button, Chips, MascotMark, Sheet, TextField, textLinkClass } from "@rent/ui"
import { SearchIcon, SmartphoneIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"

const kinds = [
  { value: "hp", label: "kindPhone" },
  { value: "tablet", label: "kindTablet" },
  { value: "jam", label: "kindWatch" },
] as const satisfies ReadonlyArray<{ readonly value: DeviceKind; readonly label: string }>

export function EsimDevices({ children, compact = false }: { readonly children: string; readonly compact?: boolean }) {
  const t = useTranslations("chrome.devices")
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<DeviceKind>("hp")
  const [query, setQuery] = useState("")
  const groups = searchDevices(query, kind)
  const options = kinds.map(({ value, label }) => ({ value, label: t(label) }))
  const question = query.trim() ? t("askDevice", { device: query.trim() }) : t("ask")
  return (
    <>
      {compact ? (
        <Button tone="sun" size="sm" aria-haspopup="dialog" aria-label={t("open", { label: children })} onClick={() => setOpen(true)}>
          <MascotMark task="check" />
          {children}
        </Button>
      ) : (
        <ActionRow icon={<SmartphoneIcon strokeWidth={2} absoluteStrokeWidth />} title={children} text={t("searchHint")} onClick={() => setOpen(true)} />
      )}
      <Sheet open={open} onOpenChange={setOpen} title={t("title")} description={t("description")} wide>
        <div className="grid gap-5">
          <TextField label={t("search")} icon={<SearchIcon strokeWidth={2} absoluteStrokeWidth />} inputMode="search" enterKeyHint="search" autoComplete="off" placeholder={t("example")} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          <Chips label={t("kind")} value={kind} onValueChange={setKind} options={options} />
          <div aria-live="polite" className="device-list">
            {groups.map(({ brand, models }) => (
              <section key={brand} aria-label={brand}>
                <h3 className="control">{brand}</h3>
                <ul className="mt-1 columns-1 gap-6 text-small sm:columns-2">
                  {models.map((model) => (
                    <li key={model} className="py-1">
                      {model}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {groups.length === 0 ? <p className="text-small">{t("notFound")}</p> : null}
          </div>
          <p className="text-small text-ink-soft">
            {t("unsure")}{" "}
            <a href={askConsultant(question)} target="_blank" rel="noreferrer" className={textLinkClass("text-small text-ink")}>
              {t("askWhatsapp")}
            </a>
          </p>
        </div>
      </Sheet>
    </>
  )
}
