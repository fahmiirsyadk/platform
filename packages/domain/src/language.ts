import { Schema } from "effect"

export const Language = Schema.Literals(["id", "en"])
export type Language = typeof Language.Type

export const languages: ReadonlyArray<Language> = Language.literals

export const spoken = <T extends { readonly en?: object | undefined }>(item: T, language: Language): T => (language === "en" && item.en ? { ...item, ...item.en } : item)
