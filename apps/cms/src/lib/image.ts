import { mediaRules } from "@rent/domain"

const encoded = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.84))

export async function shrink(file: File): Promise<Uint8Array | null> {
  const picture = await createImageBitmap(file).catch(() => null)
  if (!picture) return null
  const scale = Math.min(1, mediaRules.longestSide / Math.max(picture.width, picture.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  const webp = await encoded(canvas, "image/webp")
  const blob = webp?.type === "image/webp" ? webp : await encoded(canvas, "image/jpeg")
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null
}
