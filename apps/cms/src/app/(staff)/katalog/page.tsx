import { redirect } from "next/navigation"
import { sectionForKind } from "@/features/catalog/sections"

export default async function Page({ searchParams }: { readonly searchParams: Promise<{ readonly jenis?: string; readonly di?: string }> }) {
  const params = await searchParams
  const section = sectionForKind(params.jenis)
  const query = new URLSearchParams()
  if (params.jenis && section.kinds.length > 1 && section.kinds.includes(params.jenis as (typeof section.kinds)[number])) query.set("jenis", params.jenis)
  if (params.di) query.set("di", params.di)
  redirect(query.size > 0 ? `${section.href}?${query.toString()}` : section.href)
}
