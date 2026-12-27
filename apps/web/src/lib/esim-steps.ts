import { useTranslations } from "next-intl"

type Step = { readonly title: string; readonly text: string }

export type Os = "iphone" | "android"

export const osOptions = [
  { value: "iphone", label: "iPhone" },
  { value: "android", label: "Android" },
] as const

export function useInstallSteps(os: Os, place: string): ReadonlyArray<Step> {
  const t = useTranslations("words.esim")
  return [
    { title: t(`${os}.title`), text: t(`${os}.scan`) },
    { title: t("line"), text: t(`${os}.line`) },
    { title: t("landing"), text: t("landingText", { place }) },
  ]
}
