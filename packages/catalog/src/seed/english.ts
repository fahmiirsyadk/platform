import english from "./english.json" with { type: "json" }

type Said = Readonly<Record<string, string>>

const texts = english as unknown as Readonly<Record<string, Readonly<Record<string, Said>>>> & { readonly office: Said }

export const said = <T extends object>(kind: "region" | "destination" | "area" | "banner" | "product" | "campaign" | "booth" | "question", id: string, item: T): T => {
  const en = texts[kind]?.[id]
  return en ? { ...item, en } : item
}

export const officeInEnglish = texts.office

type Body = Readonly<Record<string, unknown>>

const isBody = (value: unknown): value is Body => typeof value === "object" && value !== null && !Array.isArray(value)

export function withEnglish(kept: Body, fresh: Body): Body {
  const next: Record<string, unknown> = { ...kept }
  for (const [key, value] of Object.entries(fresh)) {
    const own = kept[key]
    if (key !== "en" && isBody(value) && isBody(own)) next[key] = withEnglish(own, value)
  }
  if (!isBody(fresh.en)) return next
  const same = Object.entries(fresh.en).filter(([key]) => kept[key] === fresh[key])
  if (same.length > 0) next.en = { ...Object.fromEntries(same), ...(isBody(kept.en) ? kept.en : {}) }
  return next
}
