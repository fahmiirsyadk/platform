import { revalidateTag } from "next/cache"
import { catalogTag, newestVersion } from "@/lib/catalog"

let shown: number | undefined

export async function POST() {
  const version = await newestVersion()
  if (version !== undefined && version !== shown) {
    revalidateTag(catalogTag, { expire: 0 })
    shown = version
  }
  return new Response(null, { status: 204 })
}
