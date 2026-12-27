import { catalogScript, hasCatalog } from "@rent/catalog"
import { loadCatalog } from "@/lib/catalog"

export async function GET(_request: Request, { params }: { readonly params: Promise<{ readonly file: string }> }) {
  const current = await loadCatalog()
  const asked = Number.parseInt((await params).file, 10)
  const known = hasCatalog(asked)
  const settled = process.env.NODE_ENV === "production" && known && asked > 0
  return new Response(catalogScript(known ? asked : current), {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": settled ? "public, max-age=31536000, immutable" : "no-store" },
  })
}
