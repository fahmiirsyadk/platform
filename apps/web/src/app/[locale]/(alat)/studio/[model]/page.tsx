import { notFound } from "next/navigation"
import { StudioShot } from "./studio-shot"

export default async function StudioPage({ params }: { readonly params: Promise<{ model: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { model } = await params
  return <StudioShot model={model} />
}
