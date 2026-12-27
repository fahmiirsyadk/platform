import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { SystemGallery } from "./gallery"

export const metadata: Metadata = { title: "Design system", robots: { index: false } }

export default function SystemPage() {
  if (process.env.NODE_ENV === "production") notFound()
  return <SystemGallery />
}
