"use client"

import { Address, type AddressKind } from "@rent/domain"
import { Button, Chips, DigitsField, SelectField, Sheet, StackField, TextField, Wrong, textLinkClass, useSmallTouch } from "@rent/ui"
import { Building2Icon, HouseIcon, MapPinnedIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type KeyboardEvent, useId, useRef, useState } from "react"
import { Flag } from "@/components/flag"
import { provinces } from "@/content/provinces"
import { useProblems, useForm } from "@/lib/form"
import { useRegions } from "@/lib/use-regions"
import { localDigits, phone, phoneGroups, readablePhone } from "./phone"

const icons = { rumah: HouseIcon, kantor: Building2Icon, lainnya: MapPinnedIcon } as const

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

const kinds = [
  { value: "rumah", label: "kind.house", Icon: icons.rumah },
  { value: "kantor", label: "kind.office", Icon: icons.kantor },
  { value: "lainnya", label: "kind.other", Icon: icons.lainnya },
] as const

type Level = "province" | "city" | "district" | "village"

const after = { province: "city", city: "district", district: "village", village: null } as const

type Draft = Record<Exclude<keyof Address, "kind">, string> & { readonly kind: AddressKind }

const empty: Draft = { kind: "rumah", name: "", phone: "", province: "", city: "", district: "", village: "", postal: "", street: "", note: "" }

const clean = (draft: Draft): Draft => ({ ...draft, phone: phone(draft.phone) })

interface AddressPickerProps {
  readonly value: Address | null
  readonly onValueChange: (address: Address) => void
  readonly error?: string | undefined
  readonly person: { readonly name: string; readonly phone: string }
}

interface AddressSheetProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly initial: Draft
  readonly onSave: (address: Address) => void
}

function AddressSheet({ open, onOpenChange, initial, onSave }: AddressSheetProps) {
  const t = useTranslations("checkout.address")
  const problemsIn = useProblems()
  const form = useForm<Draft>({ initial })
  const { values: draft, set } = form
  const { regions, failed } = useRegions(draft.province)
  const stacked = useSmallTouch() && !failed
  const [asking, setAsking] = useState<Level | null>(null)
  const street = useRef<HTMLInputElement>(null)
  const districts = regions?.find(([name]) => name === draft.city)?.[1]
  const villages = districts?.find(([name]) => name === draft.district)?.[1]

  const save = () =>
    void form.submit({
      check: (now) => problemsIn<keyof Draft>(Address, clean(now)),
      send: (now) => {
        onSave(clean(now))
        onOpenChange(false)
      },
    })
  const enter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.defaultPrevented || !(event.target instanceof HTMLInputElement) || event.target.ariaExpanded === "true") return
    event.preventDefault()
    save()
  }
  const pick = (key: Level, next: string) => {
    if (next === draft[key]) return
    const below = { province: { city: "", district: "", village: "", postal: "" }, city: { district: "", village: "", postal: "" }, district: { village: "", postal: "" }, village: { postal: villages?.find(([name]) => name === next)?.[1] ?? "" } }[key]
    set({ [key]: next, ...below })
  }
  const names = (options: ReadonlyArray<readonly [string, ...unknown[]]> | undefined) => options?.map(([name]) => name)
  const level = (key: Level, options: ReadonlyArray<readonly [string, ...unknown[]]> | undefined, above: string) => {
    return {
      value: draft[key],
      error: options ? form.problems[key] : undefined,
      options: names(options) ?? [],
      disabled: !options,
      placeholder: options ? t("pickOrType") : above,
      open: Boolean(options) && asking === key,
      onOpenChange: (open: boolean) => setAsking((now) => (open ? key : now === key ? null : now)),
      onValueChange: (next: string) => {
        if (next === draft[key]) return
        pick(key, next)
        if (next === "") return
        setAsking(after[key])
        if (key === "village") requestAnimationFrame(() => street.current?.focus())
      },
    }
  }
  return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={t("title")}
        wide
        footer={
          <>
            <Button tone="white" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button tone="brand" onClick={save}>
              {t("save")}
            </Button>
          </>
        }
      >
        <div ref={form.ref} onKeyDown={enter} className="grid gap-5">
          <Chips label={t("kindLabel")} className="max-sm:[&>.chip]:flex-1 max-sm:[&>.chip]:px-2" value={draft.kind} onValueChange={(kind) => set({ kind })} options={kinds.map(({ value, label, Icon }) => ({ value, label: (
            <span className="inline-flex items-center gap-2">
              <Icon aria-hidden="true" className="size-4.5 max-sm:hidden" {...line} />
              {t(label)}
            </span>
          ) }))} />
          <div className="fields">
            <TextField label={t("recipient")} autoComplete="shipping name" placeholder={t("example.name")} {...form.text("name")} />
            <DigitsField label={t("phone")} lead={<><Flag code="ID" className="w-5" /> +62</>} type="tel" autoComplete="shipping tel" placeholder="812 3456 7890" groups={phoneGroups} clean={localDigits} {...form.choice("phone")} />
            {stacked ? (
              <StackField
                label={t("region")}
                placeholder={t("regionHint")}
                error={form.problems.province ?? form.problems.city ?? form.problems.district ?? form.problems.village}
                after={street}
                onPick={(key, next) => pick(key as Level, next)}
                levels={[
                  { key: "province", label: t("province"), value: draft.province, options: provinces },
                  { key: "city", label: t("city"), value: draft.city, options: names(regions ?? undefined) },
                  { key: "district", label: t("district"), value: draft.district, options: names(districts) },
                  { key: "village", label: t("village"), value: draft.village, options: names(villages) },
                ]}
              />
            ) : (
              <SelectField label={t("province")} {...level("province", provinces.map((name) => [name]), "")} />
            )}
            {stacked ? null : failed ? (
              <>
                <TextField label={t("city")} autoComplete="shipping address-level2" placeholder={t("example.city")} {...form.text("city")} />
                <TextField label={t("district")} autoComplete="shipping address-level3" placeholder={t("example.district")} {...form.text("district")} />
                <TextField label={t("village")} autoComplete="shipping address-level4" placeholder={t("example.village")} {...form.text("village")} />
              </>
            ) : (
              <>
                <SelectField label={t("city")} {...level("city", regions ?? undefined, draft.province ? t("loading") : t("pickProvince"))} />
                <SelectField label={t("district")} {...level("district", districts, t("pickCity"))} />
                <SelectField label={t("village")} {...level("village", villages, t("pickDistrict"))} />
              </>
            )}
            <TextField ref={street} full label={t("street")} autoComplete="shipping street-address" placeholder={t("example.street")} {...form.text("street")} />
            <DigitsField label={t("postal")} autoComplete="shipping postal-code" placeholder="12950" groups={[5]} clean={(digits) => digits.slice(0, 5)} {...form.choice("postal")} />
            <TextField label={t("note")} placeholder={t("example.note")} enterKeyHint="done" {...form.text("note")} />
          </div>
        </div>
      </Sheet>
  )
}

export function AddressPicker({ value, onValueChange, error, person }: AddressPickerProps) {
  const t = useTranslations("checkout.address")
  const [sheet, setSheet] = useState({ open: false, round: 0 })
  const edit = () => setSheet(({ round }) => ({ open: true, round: round + 1 }))
  const Icon = icons[value?.kind ?? "rumah"]
  const wrong = useId()

  return (
    <div>
      <div className="address-card" data-error={error ? "" : undefined}>
        <span aria-hidden="true" className="pickup-icon mb-0!">
          <Icon {...line} />
        </span>
        {value ? (
          <>
            <p className="min-w-0 flex-1">
              <span className="control block">
                {value.name}
              </span>
              <span className="block text-small text-ink-soft">{readablePhone(value.phone)}</span>
              <span className="block text-small text-ink-soft">{value.street}</span>
              <span className="block text-small text-pretty text-ink-soft">
                {value.village}, {value.district}, {value.city}, {value.province} {value.postal}
              </span>
            </p>
            <button type="button" onClick={edit} className={textLinkClass("text-small")}>
              {t("change")}
            </button>
          </>
        ) : (
          <>
            <p className="control min-w-0 flex-1 basis-40">{t("askWhere")}</p>
            <Button tone={error ? "white" : "brand"} size="sm" className="max-sm:w-full" name="address" onClick={edit} aria-invalid={error ? true : undefined} aria-describedby={error ? wrong : undefined}>
              {t("fill")}
            </Button>
          </>
        )}
        {error ? <Wrong id={wrong}>{error}</Wrong> : null}
      </div>

      <AddressSheet
        key={sheet.round}
        open={sheet.open}
        onOpenChange={(open) => setSheet((now) => ({ ...now, open }))}
        initial={value ? { ...empty, ...value, phone: localDigits(value.phone) } : { ...empty, ...person }}
        onSave={onValueChange}
      />
    </div>
  )
}
